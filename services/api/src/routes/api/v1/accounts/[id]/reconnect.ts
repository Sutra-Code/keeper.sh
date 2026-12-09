/* Token access to the dashboard's own handler: same validation, same owner checks. */
import { withV1Auth, withWideEvent } from "@/utils/middleware";
import { sessionRouteHandlers } from "@/routes/api/accounts/[id]/reconnect";

const POST = withWideEvent(withV1Auth(sessionRouteHandlers.POST));

export { POST };
