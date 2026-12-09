/* Token access to the dashboard's own handler: same validation, same owner checks. */
import { withV1Auth, withWideEvent } from "@/utils/middleware";
import { sessionRouteHandlers } from "@/routes/api/accounts/[id]";

const GET = withWideEvent(withV1Auth(sessionRouteHandlers.GET));
const PATCH = withWideEvent(withV1Auth(sessionRouteHandlers.PATCH));
const DELETE = withWideEvent(withV1Auth(sessionRouteHandlers.DELETE));

export { GET, PATCH, DELETE };
