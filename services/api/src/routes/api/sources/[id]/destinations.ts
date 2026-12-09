import { calendarsTable } from "@keeper.sh/database/schema";
import { and, eq } from "drizzle-orm";
import { withAuth, withWideEvent } from "@/utils/middleware";
import type { AuthenticatedRouteCallback } from "@/utils/middleware";
import { database } from "@/context";
import {
  getDestinationsForSource,
  changeDestinationsForSource,
} from "@/utils/source-destination-mappings";
import {
  handleGetSourceDestinationsRoute,
  handlePatchSourceDestinationsRoute,
  handlePutSourceDestinationsRoute,
} from "./mapping-routes";

const handleGet: AuthenticatedRouteCallback = ({ params, userId }) =>
  handleGetSourceDestinationsRoute(
    { params, userId },
    {
      getDestinationsForSource,
      sourceExists: async (userIdToCheck, sourceCalendarId) => {
        const [source] = await database
          .select({ id: calendarsTable.id })
          .from(calendarsTable)
          .where(
            and(
              eq(calendarsTable.id, sourceCalendarId),
              eq(calendarsTable.userId, userIdToCheck),
            ),
          )
          .limit(1);

        return Boolean(source);
      },
    },
  );

const GET = withWideEvent(withAuth(handleGet));

const handlePut: AuthenticatedRouteCallback = async ({ request, params, userId }) => {
  const payload = await request.json();
  return handlePutSourceDestinationsRoute(
    { body: payload, params, userId },
    { changeDestinationsForSource },
  );
};

const PUT = withWideEvent(withAuth(handlePut));

const handlePatch: AuthenticatedRouteCallback = async ({ request, params, userId }) => {
  const payload = await request.json();
  return handlePatchSourceDestinationsRoute(
    { body: payload, params, userId },
    { changeDestinationsForSource },
  );
};

const PATCH = withWideEvent(withAuth(handlePatch));

/** The same handlers without the session-only wrapper, for the /api/v1 routes. */
const sessionRouteHandlers = { GET: handleGet, PUT: handlePut, PATCH: handlePatch };

export { GET, PATCH, PUT, sessionRouteHandlers };
