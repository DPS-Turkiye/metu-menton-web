import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as feed } from "@/app/api/office-hours/calendar/[token]/route";
import { fetchCalendarFeed } from "@/lib/api/office-hours-calendar";
import { Locale } from "@/lib/i18n";
import { backendResponse } from "@test/fixtures/route-handlers";

vi.mock("@/lib/api/office-hours-calendar", () => ({
  fetchCalendarFeed: vi.fn(),
}));

const TOKEN = "t".repeat(43);
const CALENDAR = "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n";

function feedRequest(segment: string, query = "", forwardedFor?: string) {
  return feed(
    new NextRequest(
      `http://localhost/api/office-hours/calendar/${segment}${query}`,
      forwardedFor === undefined
        ? undefined
        : { headers: { "x-forwarded-for": forwardedFor } },
    ),
    { params: Promise.resolve({ token: segment }) },
  );
}

describe("office hours calendar feed (the open route Moodle fetches)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_OFFICE_HOURS_CALENDAR_FEED_ENABLED", "true");
  });

  it("lets one address fetch 300 times a minute, then asks it to wait", async () => {
    vi.mocked(fetchCalendarFeed).mockResolvedValue(backendResponse(CALENDAR));
    for (let i = 0; i < 300; i++) {
      expect((await feedRequest(TOKEN, "", "198.51.100.7")).status).toBe(200);
    }

    const refused = await feedRequest(TOKEN, "", "198.51.100.7");

    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(fetchCalendarFeed).toHaveBeenCalledTimes(300);
    expect((await feedRequest(TOKEN, "", "198.51.100.8")).status).toBe(200);
  });

  it("serves the backend's calendar as an uncached, unindexed .ics", async () => {
    vi.mocked(fetchCalendarFeed).mockResolvedValue(backendResponse(CALENDAR));

    const response = await feedRequest(`${TOKEN}.ics`, "?lang=en");

    expect(fetchCalendarFeed).toHaveBeenCalledWith(TOKEN, Locale.En);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/calendar; charset=utf-8",
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(await response.text()).toBe(CALENDAR);
  });

  it("never asks the backend about something that can't be a token", async () => {
    const response = await feedRequest("..%2F..%2Fusers");

    expect(response.status).toBe(404);
    expect(fetchCalendarFeed).not.toHaveBeenCalled();
  });

  it("passes the backend's limit for a link on as a 429 with its wait", async () => {
    vi.mocked(fetchCalendarFeed).mockResolvedValue({
      ...backendResponse("", 429),
      headers: { "x-rate-limit-retry-after-seconds": "42" },
    });

    const response = await feedRequest(TOKEN, "", "198.51.100.9");

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
  });

  it("answers an unknown or reset link with 404, and any other failure with 502", async () => {
    vi.mocked(fetchCalendarFeed).mockResolvedValueOnce(
      backendResponse("", 404),
    );
    expect((await feedRequest(TOKEN)).status).toBe(404);

    vi.mocked(fetchCalendarFeed).mockResolvedValueOnce(
      backendResponse("", 500),
    );
    expect((await feedRequest(TOKEN)).status).toBe(502);

    vi.mocked(fetchCalendarFeed).mockRejectedValueOnce(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = await feedRequest(TOKEN);
    expect(failed.status).toBe(502);
    expect(failed.headers.get("Content-Type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(fetchCalendarFeed).toHaveBeenLastCalledWith(TOKEN, Locale.Tr);
  });
});

describe("office hours calendar routes while the links are off", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_OFFICE_HOURS_CALENDAR_FEED_ENABLED", "");
  });

  it("answers 404 and asks the backend nothing", async () => {
    expect((await feedRequest(TOKEN)).status).toBe(404);
    expect(fetchCalendarFeed).not.toHaveBeenCalled();
  });
});
