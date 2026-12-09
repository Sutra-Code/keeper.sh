import { createSourceSchema } from "@keeper.sh/data-schemas";
import { withAuth, withWideEvent } from "@/utils/middleware";
import type { AuthenticatedRouteCallback } from "@/utils/middleware";
import {
  InvalidSourceUrlError,
  SourceLimitError,
  createSource,
  getUserSources,
} from "@/utils/sources";
import {
  handleGetIcsSourcesRoute,
  handlePostIcsSourceRoute,
} from "./source-routes";
import { noteUserMilestone } from "@/utils/user-milestones";

const handleGet: AuthenticatedRouteCallback = ({ userId }) =>
  handleGetIcsSourcesRoute(
    { userId },
    {
      getUserSources,
    },
  );

const GET = withWideEvent(withAuth(handleGet));

const handlePost: AuthenticatedRouteCallback = async ({ request, userId }) => {
  const body = await request.json();
  return handlePostIcsSourceRoute(
    { body, userId },
    {
      createSource: async (sourceUserId, name, url) => {
        const source = await createSource(sourceUserId, name, url);
        noteUserMilestone(sourceUserId, "first_calendar_connected");
        return source;
      },
      isInvalidSourceUrlError: (error): error is InvalidSourceUrlError =>
        error instanceof InvalidSourceUrlError,
      isSourceLimitError: (error): error is SourceLimitError =>
        error instanceof SourceLimitError,
      parseCreateSourceBody: (value) => createSourceSchema.assert(value),
    },
  );
};

const POST = withWideEvent(withAuth(handlePost));

/** The same handlers without the session-only wrapper, for the /api/v1 routes. */
const sessionRouteHandlers = { GET: handleGet, POST: handlePost };

export { GET, POST, sessionRouteHandlers };
