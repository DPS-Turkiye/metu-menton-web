import { beforeEach, describe, expect, it, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import {
  getCourseCalendarLink,
  getPersonalCalendarLink,
  resetCourseCalendarLink,
  resetPersonalCalendarLink,
} from "@/lib/client/office-hours-calendar";
import { officeHoursUserPath } from "@/lib/client/office-hours-session";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/client/office-hours-session", () => ({
  ON_OFFICE_HOURS_SESSION: { sessionRetried: true },
  officeHoursUserPath: vi.fn((suffix: string) =>
    Promise.resolve(`/api/office-hours/users/u%2F1/${suffix}`),
  ),
}));

const TOKEN = "Ab3_-".repeat(8) + "xyz";
const LINK = `${window.location.origin}/api/office-hours/calendar/${TOKEN}.ics?lang=tr`;

describe("office hours calendar link client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const ok = { status: 200, data: { token: TOKEN } };
    vi.mocked(backendHttp.get).mockResolvedValue(ok);
    vi.mocked(backendHttp.post).mockResolvedValue(ok);
  });

  it("asks for the session person's own link and answers it on this site's address", async () => {
    await expect(getPersonalCalendarLink()).resolves.toEqual({ url: LINK });
    expect(officeHoursUserPath).toHaveBeenCalledWith("calendar-feed");
    // On the launch's session: its 401 must not start a Menton session and retry.
    expect(backendHttp.get).toHaveBeenCalledWith(
      "/api/office-hours/users/u%2F1/calendar-feed",
      { sessionRetried: true },
    );
  });

  it("resets the personal link", async () => {
    await expect(resetPersonalCalendarLink()).resolves.toEqual({ url: LINK });
    expect(backendHttp.post).toHaveBeenCalledWith(
      "/api/office-hours/users/u%2F1/calendar-feed/reset",
      undefined,
      { sessionRetried: true },
    );
  });

  it("asks for and resets a course's link, encoding the course id", async () => {
    await getCourseCalendarLink("c/1");
    expect(backendHttp.get).toHaveBeenCalledWith(
      "/api/office-hours/users/u%2F1/courses/c%2F1/calendar-feed",
      { sessionRetried: true },
    );
    await resetCourseCalendarLink("c/1");
    expect(backendHttp.post).toHaveBeenCalledWith(
      "/api/office-hours/users/u%2F1/courses/c%2F1/calendar-feed/reset",
      undefined,
      { sessionRetried: true },
    );
  });

  it("throws the backend's refusal", async () => {
    vi.mocked(backendHttp.post).mockResolvedValue({
      status: 403,
      data: { message: "Yetkin yok." },
    });
    await expect(resetCourseCalendarLink("c/1")).rejects.toThrow("Yetkin yok.");
  });
});
