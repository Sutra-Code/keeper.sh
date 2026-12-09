import { calendarAccountsTable, oauthCredentialsTable } from "@keeper.sh/database/schema";
import { findMicrosoftApp, getMicrosoftApps, readMicrosoftRefreshToken } from "@keeper.sh/calendar";
import { and, eq } from "drizzle-orm";
import { ErrorResponse } from "@/utils/responses";
import { widelog } from "@/utils/logging";
import { getAuthorizationUrl, isOAuthProvider } from "@/utils/destinations";
import { baseUrl, database } from "@/context";

const FIRST_RESULT_LIMIT = 1;

interface ReconnectTarget {
  credentialId: string | null;
  loginHint: string | null;
}

/**
 * Resolves the account being restored. The login hint is read from the stored row rather than
 * the query so a reconnect can only ever target the account that actually broke.
 */
const resolveReconnectTarget = async (
  userId: string,
  accountId: string,
): Promise<ReconnectTarget | null> => {
  const [account] = await database
    .select({
      credentialId: calendarAccountsTable.oauthCredentialId,
      email: calendarAccountsTable.email,
    })
    .from(calendarAccountsTable)
    .where(
      and(
        eq(calendarAccountsTable.id, accountId),
        eq(calendarAccountsTable.userId, userId),
      ),
    )
    .limit(FIRST_RESULT_LIMIT);

  if (!account) {
    return null;
  }

  /* Only an email can pin a consent screen. calendar_accounts.accountId holds an opaque
     provider identifier, so hinting with it would suppress Microsoft's account picker
     while naming an account it cannot resolve. */
  const email = account.email?.trim();
  if (!email) {
    return { credentialId: account.credentialId, loginHint: null };
  }

  return { credentialId: account.credentialId, loginHint: email };
};

interface OwnedCredential {
  /** The Microsoft app that issued the stored token, so a reconnect goes back to the same one. */
  microsoftApp: string | null;
}

const findOwnedSourceCredential = async (
  userId: string,
  credentialId: string,
): Promise<OwnedCredential | null> => {
  const [credential] = await database
    .select({ refreshToken: oauthCredentialsTable.refreshToken })
    .from(oauthCredentialsTable)
    .where(
      and(
        eq(oauthCredentialsTable.id, credentialId),
        eq(oauthCredentialsTable.userId, userId),
      ),
    )
    .limit(FIRST_RESULT_LIMIT);

  if (!credential) {
    return null;
  }
  return { microsoftApp: readMicrosoftRefreshToken(credential.refreshToken).appKey };
};

/** Why an Outlook authorization cannot use the requested app, or null when it can. */
const rejectMicrosoftApp = (microsoftApp: string | null): string | null => {
  const apps = getMicrosoftApps();
  if (apps.length === 0) {
    return "Unsupported provider";
  }
  if (microsoftApp && !findMicrosoftApp(apps, microsoftApp)) {
    return "Unknown Microsoft app";
  }
  return null;
};

interface SourceAuthorizationRequest {
  provider: string | null;
  accountId: string | null;
  credentialId: string | null;
  microsoftApp: string | null;
  /** Already checked against the allow-list by the caller. */
  returnTo?: string | null;
}

type SourceAuthorizationResult = { url: string } | { response: Response };

/**
 * Builds the provider consent URL for connecting a new account or restoring a broken one.
 * Shared by the dashboard's redirecting route and the API-token connect route.
 */
const createSourceAuthorizationUrl = async (
  userId: string,
  request: SourceAuthorizationRequest,
): Promise<SourceAuthorizationResult> => {
  const { provider, accountId } = request;
  let { credentialId, microsoftApp } = request;
  let loginHint: string | null = null;

  if (!provider || !isOAuthProvider(provider)) {
    return { response: ErrorResponse.badRequest("Unsupported provider").toResponse() };
  }

  widelog.set("provider.name", provider);
  widelog.set("oauth.is_reconnect", Boolean(accountId ?? credentialId));

  if (accountId) {
    const target = await resolveReconnectTarget(userId, accountId);
    if (!target) {
      return { response: ErrorResponse.notFound("Calendar account not found").toResponse() };
    }
    ({ credentialId, loginHint } = target);
  }

  if (credentialId) {
    const owned = await findOwnedSourceCredential(userId, credentialId);
    if (!owned) {
      return { response: ErrorResponse.notFound("Source credential not found").toResponse() };
    }
    microsoftApp = owned.microsoftApp ?? microsoftApp;
  }

  if (provider === "outlook") {
    const rejection = rejectMicrosoftApp(microsoftApp);
    if (rejection) {
      return { response: ErrorResponse.badRequest(rejection).toResponse() };
    }
    widelog.set("oauth.microsoft_app", microsoftApp ?? "first");
  } else {
    microsoftApp = null;
  }

  const callbackUrl = new URL(`/api/sources/callback/${provider}`, baseUrl);
  const authorizationOptions: {
    callbackUrl: string;
    sourceCredentialId?: string;
    loginHint?: string;
    microsoftApp?: string;
    returnTo?: string;
  } = {
    callbackUrl: callbackUrl.toString(),
  };
  if (credentialId) {
    authorizationOptions.sourceCredentialId = credentialId;
  }
  if (loginHint) {
    authorizationOptions.loginHint = loginHint;
  }
  if (microsoftApp) {
    authorizationOptions.microsoftApp = microsoftApp;
  }
  if (request.returnTo) {
    authorizationOptions.returnTo = request.returnTo;
    widelog.set("oauth.has_return_to", true);
  }

  return { url: await getAuthorizationUrl(provider, userId, authorizationOptions) };
};

export { createSourceAuthorizationUrl };
export type { SourceAuthorizationRequest, SourceAuthorizationResult };
