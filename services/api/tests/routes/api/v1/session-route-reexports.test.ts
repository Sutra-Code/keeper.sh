import { describe, expect, it, vi } from "vitest";

/* Each v1 route must be the dashboard's own handler behind token auth, nothing else. */

const fakeHandlers = (route: string) => ({
  sessionRouteHandlers: Object.fromEntries(
    ["GET", "POST", "PATCH", "PUT", "DELETE"].map((method) => [method, { route, method }]),
  ),
});

vi.mock("@/utils/middleware", () => ({
  withV1Auth: (handler: unknown) => ({ auth: "v1", handler }),
  withWideEvent: (handler: unknown) => ({ wide: true, handler }),
}));

vi.mock("@/routes/api/accounts/[id]", () => fakeHandlers("accounts/[id]"));
vi.mock("@/routes/api/accounts/[id]/refresh", () => fakeHandlers("accounts/[id]/refresh"));
vi.mock("@/routes/api/accounts/[id]/reconnect", () => fakeHandlers("accounts/[id]/reconnect"));
vi.mock("@/routes/api/accounts/refresh-calendars", () => fakeHandlers("accounts/refresh-calendars"));
vi.mock("@/routes/api/sources", () => fakeHandlers("sources"));
vi.mock("@/routes/api/sources/[id]", () => fakeHandlers("sources/[id]"));
vi.mock("@/routes/api/sources/[id]/destinations", () => fakeHandlers("sources/[id]/destinations"));
vi.mock("@/routes/api/sources/[id]/sources", () => fakeHandlers("sources/[id]/sources"));
vi.mock("@/routes/api/sources/caldav/discover", () => fakeHandlers("sources/caldav/discover"));
vi.mock("@/routes/api/sources/caldav", () => fakeHandlers("sources/caldav"));
vi.mock("@/routes/api/ics", () => fakeHandlers("ics"));
vi.mock("@/routes/api/sync/status", () => fakeHandlers("sync/status"));

const ROUTES: [string, () => Promise<Record<string, unknown>>, string, string[]][] = [
  ["accounts/[id]", () => import("@/routes/api/v1/accounts/[id]"), "accounts/[id]", ["GET", "PATCH", "DELETE"]],
  ["accounts/[id]/refresh", () => import("@/routes/api/v1/accounts/[id]/refresh"), "accounts/[id]/refresh", ["POST"]],
  ["accounts/[id]/reconnect", () => import("@/routes/api/v1/accounts/[id]/reconnect"), "accounts/[id]/reconnect", ["POST"]],
  ["accounts/refresh-calendars", () => import("@/routes/api/v1/accounts/refresh-calendars"), "accounts/refresh-calendars", ["POST"]],
  ["sources", () => import("@/routes/api/v1/sources"), "sources", ["GET"]],
  ["sources/[id]", () => import("@/routes/api/v1/sources/[id]"), "sources/[id]", ["GET", "PATCH"]],
  ["sources/[id]/destinations", () => import("@/routes/api/v1/sources/[id]/destinations"), "sources/[id]/destinations", ["GET", "PUT", "PATCH"]],
  ["sources/[id]/sources", () => import("@/routes/api/v1/sources/[id]/sources"), "sources/[id]/sources", ["GET", "PUT", "PATCH"]],
  ["sources/caldav/discover", () => import("@/routes/api/v1/sources/caldav/discover"), "sources/caldav/discover", ["POST"]],
  ["sources/caldav", () => import("@/routes/api/v1/sources/caldav"), "sources/caldav", ["GET", "POST"]],
  ["ics", () => import("@/routes/api/v1/ics"), "ics", ["GET", "POST"]],
  ["sync/status", () => import("@/routes/api/v1/sync/status"), "sync/status", ["GET"]],
];

describe("v1 routes over the dashboard handlers", () => {
  it.each(ROUTES)("/api/v1/%s wraps the dashboard handler in token auth", async (_name, load, route, methods) => {
    const module = await load();

    for (const method of methods) {
      expect(module[method]).toEqual({
        handler: { auth: "v1", handler: { method, route } },
        wide: true,
      });
    }
    const exposed = ["GET", "POST", "PATCH", "PUT", "DELETE"].filter((method) => method in module);
    expect(exposed.toSorted()).toEqual(methods.toSorted());
  });
});
