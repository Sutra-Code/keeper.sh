/* Token access to the dashboard's own handler: same validation, same owner checks. */
import { withV1Auth, withWideEvent } from "@/utils/middleware";
import { sessionRouteHandlers } from "@/routes/api/sources/[id]";

const GET = withWideEvent(withV1Auth(sessionRouteHandlers.GET));
const PATCH = withWideEvent(withV1Auth(sessionRouteHandlers.PATCH));

export { GET, PATCH };
