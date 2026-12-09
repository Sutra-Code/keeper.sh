import { beforeEach, describe, expect, it, vi } from "vitest";
import { createOutlookEvent } from "../../../src/mutations/providers/outlook";
import type { EventInput } from "../../../src/types";

const INPUT = {
  calendarId: "00000000-0000-4000-8000-00000000a002",
  endTime: "2027-05-10T09:00:00Z",
  isAllDay: false,
  startTime: "2027-05-10T08:00:00Z",
  title: "Planning",
} as EventInput;

const stubOutlookFetch = (): ReturnType<typeof vi.fn> => {
  const fetchMock = vi.fn(() => Promise.resolve(Response.json({ iCalUId: "uid-outlook", id: "outlook-event" })));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const readRequestedUrl = (fetchMock: ReturnType<typeof vi.fn>): string => {
  const [target] = fetchMock.mock.calls[0] ?? [];
  return String(target);
};

describe("creating an Outlook event", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("writes into the calendar the event was created for", async () => {
    const fetchMock = stubOutlookFetch();

    const result = await createOutlookEvent("token", INPUT, "AAMkAD/work+calendar=");

    expect(result.success).toBe(true);
    expect(readRequestedUrl(fetchMock)).toBe(
      "https://graph.microsoft.com/v1.0/me/calendars/AAMkAD%2Fwork%2Bcalendar%3D/events",
    );
  });

  it("falls back to the default calendar when the calendar id is unknown", async () => {
    const fetchMock = stubOutlookFetch();

    await createOutlookEvent("token", INPUT, null);

    expect(readRequestedUrl(fetchMock)).toBe("https://graph.microsoft.com/v1.0/me/calendar/events");
  });
});
