import { createKeeperApi } from "@/read-models";
import { withAuth, withWideEvent } from "@/utils/middleware";
import type { AuthenticatedRouteCallback } from "@/utils/middleware";
import { database } from "@/context";

const keeperApi = createKeeperApi(database);

const handleGet: AuthenticatedRouteCallback = async ({ userId }) => {
  const destinations = await keeperApi.getSyncStatuses(userId);
  return Response.json({ destinations });
};

const GET = withWideEvent(withAuth(handleGet));

/** The same handlers without the session-only wrapper, for the /api/v1 routes. */
const sessionRouteHandlers = { GET: handleGet };

export { GET, sessionRouteHandlers };
