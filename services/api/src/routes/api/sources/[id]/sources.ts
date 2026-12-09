import { calendarsTable } from "@keeper.sh/database/schema";
import { and, eq } from "drizzle-orm";
import { withAuth, withWideEvent } from "@/utils/middleware";
import type { AuthenticatedRouteCallback } from "@/utils/middleware";
import { database } from "@/context";
import {
  getSourcesForDestination,
  changeSourcesForDestination,
} from "@/utils/source-destination-mappings";
import {
  handleGetSourcesForDestinationRoute,
  handlePatchSourcesForDestinationRoute,
  handlePutSourcesForDestinationRoute,
} from "./mapping-routes";

const handleGet: AuthenticatedRouteCallback = ({ params, userId }) => handleGetSourcesForDestinationRoute(
    { params, userId },
    {
      destinationExists: async (userIdToCheck, destinationCalendarId) => {
        const [destination] = await database
          .select({ id: calendarsTable.id })
          .from(calendarsTable)
          .where(
            and(
              eq(calendarsTable.id, destinationCalendarId),
              eq(calendarsTable.userId, userIdToCheck),
            ),
          )
          .limit(1);

        return Boolean(destination);
      },
      getSourcesForDestination,
    },
  );

const GET = withWideEvent(withAuth(handleGet));

const handlePut: AuthenticatedRouteCallback = async ({ request, params, userId }) => {
  const payload = await request.json();
  return handlePutSourcesForDestinationRoute(
    { body: payload, params, userId },
    { changeSourcesForDestination },
  );
};

const PUT = withWideEvent(withAuth(handlePut));

const handlePatch: AuthenticatedRouteCallback = async ({ request, params, userId }) => {
  const payload = await request.json();
  return handlePatchSourcesForDestinationRoute(
    { body: payload, params, userId },
    { changeSourcesForDestination },
  );
};

const PATCH = withWideEvent(withAuth(handlePatch));

/** The same handlers without the session-only wrapper, for the /api/v1 routes. */
const sessionRouteHandlers = { GET: handleGet, PUT: handlePut, PATCH: handlePatch };

export { GET, PATCH, PUT, sessionRouteHandlers };
