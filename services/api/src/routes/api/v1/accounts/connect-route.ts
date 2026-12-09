import { ErrorResponse } from "@/utils/responses";
import type { SourceAuthorizationRequest, SourceAuthorizationResult } from "@/utils/source-authorization";

const CONNECT_PROVIDERS = new Set(["google", "outlook"]);
const CONNECT_FIELDS = new Set(["provider", "accountId", "returnTo"]);

interface ConnectRouteDependencies {
  allowedReturnToOrigins: Set<string>;
  createAuthorizationUrl: (
    userId: string,
    request: SourceAuthorizationRequest,
  ) => Promise<SourceAuthorizationResult>;
  resolveReturnTo: (candidate: unknown, allowedOrigins: Set<string>) => string | null;
}

type OptionalField = { valid: true; value: string | null } | { valid: false };

const readOptionalString = (body: Record<string, unknown>, key: string): OptionalField => {
  if (!(key in body) || body[key] === null) {
    return { valid: true, value: null };
  }
  const value = body[key];
  if (typeof value !== "string" || value.length === 0) {
    return { valid: false };
  }
  return { valid: true, value };
};

/**
 * Starts an OAuth connection for an API-token client. Unlike the dashboard route it answers
 * with the consent URL instead of redirecting, so the client can open it itself.
 */
const handleConnectAccountRoute = async (
  body: unknown,
  userId: string,
  dependencies: ConnectRouteDependencies,
): Promise<Response> => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return ErrorResponse.badRequest("A JSON body with a provider is required").toResponse();
  }
  const record: Record<string, unknown> = { ...body };

  if (Object.keys(record).some((key) => !CONNECT_FIELDS.has(key))) {
    return ErrorResponse.badRequest("Only provider, accountId and returnTo are accepted").toResponse();
  }

  const { provider } = record;
  if (typeof provider !== "string" || !CONNECT_PROVIDERS.has(provider)) {
    return ErrorResponse.badRequest("Unsupported provider").toResponse();
  }

  const accountId = readOptionalString(record, "accountId");
  if (!accountId.valid) {
    return ErrorResponse.badRequest("accountId must be a string").toResponse();
  }

  let returnTo: string | null = null;
  if ("returnTo" in record && record.returnTo !== null) {
    returnTo = dependencies.resolveReturnTo(record.returnTo, dependencies.allowedReturnToOrigins);
    if (!returnTo) {
      return ErrorResponse.badRequest("returnTo is not an allowed address").toResponse();
    }
  }

  const result = await dependencies.createAuthorizationUrl(userId, {
    accountId: accountId.value,
    credentialId: null,
    microsoftApp: null,
    provider,
    returnTo,
  });

  if ("response" in result) {
    return result.response;
  }

  return Response.json({ url: result.url });
};

export { handleConnectAccountRoute };
export type { ConnectRouteDependencies };
