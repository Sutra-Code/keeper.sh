import { withAuth, withWideEvent } from "@/utils/middleware";
import type { AuthenticatedRouteCallback } from "@/utils/middleware";
import { database } from "@/context";
import { createKeeperApi } from "@/read-models";

const keeperApi = createKeeperApi(database);

const handleGet: AuthenticatedRouteCallback = async ({ userId }) =>
  Response.json(await keeperApi.listSources(userId));

const GET = withWideEvent(withAuth(handleGet));

/** The same handlers without the session-only wrapper, for the /api/v1 routes. */
const sessionRouteHandlers = { GET: handleGet };

export { GET, sessionRouteHandlers };
