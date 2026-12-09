import { withV1Auth, withWideEvent } from "@/utils/middleware";
import { createSourceAuthorizationUrl } from "@/utils/source-authorization";
import { resolveReturnTo } from "@/utils/oauth-return-to";
import { oauthReturnToOrigins } from "@/context";
import { handleConnectAccountRoute } from "./connect-route";

const POST = withWideEvent(
  withV1Auth(async ({ request, userId }) => {
    const body: unknown = await request.json().catch(() => null);
    return handleConnectAccountRoute(body, userId, {
      allowedReturnToOrigins: oauthReturnToOrigins,
      createAuthorizationUrl: createSourceAuthorizationUrl,
      resolveReturnTo,
    });
  }),
);

export { POST };
