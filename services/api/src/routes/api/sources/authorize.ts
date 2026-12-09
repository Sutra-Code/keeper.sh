import { withAuth, withWideEvent } from "@/utils/middleware";
import { ErrorResponse } from "@/utils/responses";
import { sourceAuthorizeQuerySchema } from "@/utils/request-query";
import { createSourceAuthorizationUrl } from "@/utils/source-authorization";

const GET = withWideEvent(
  withAuth(async ({ request, userId }) => {
    const url = new URL(request.url);
    const query = Object.fromEntries(url.searchParams.entries());

    if (!sourceAuthorizeQuerySchema.allows(query)) {
      return ErrorResponse.badRequest("Unsupported provider").toResponse();
    }

    const result = await createSourceAuthorizationUrl(userId, {
      accountId: url.searchParams.get("accountId"),
      credentialId: url.searchParams.get("credentialId"),
      microsoftApp: url.searchParams.get("app"),
      provider: url.searchParams.get("provider"),
    });

    if ("response" in result) {
      return result.response;
    }

    return Response.redirect(result.url);
  }),
);

export { GET };
