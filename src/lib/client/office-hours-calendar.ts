import { clientLocale } from "@/i18n/client-texts";
import type { OfficeHoursCalendarLink } from "@/interfaces/office-hours";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import {
  officeHoursUserPath,
  ON_OFFICE_HOURS_SESSION,
} from "@/lib/client/office-hours-session";
import { calendarFeedUrl } from "@/lib/office-hours-calendar";

/** The secret part of a calendar link Moodle subscribes to (FR-OH-23). */
type CalendarFeedToken = { token: string };

const PERSONAL = "calendar-feed";

function coursePath(courseId: string) {
  return `courses/${encodeURIComponent(courseId)}/calendar-feed`;
}

/**
 * The backend hands out only the token, under the office-hours session's own person; the link is this app's public
 * feed address, in the language the person reads the app in.
 */
async function calendarLink(
  method: "get" | "post",
  path: string,
): Promise<OfficeHoursCalendarLink> {
  const url = await officeHoursUserPath(path);
  const { token } = requireSuccess(
    method === "get"
      ? await backendHttp.get<CalendarFeedToken>(url, ON_OFFICE_HOURS_SESSION)
      : await backendHttp.post<CalendarFeedToken>(
          url,
          undefined,
          ON_OFFICE_HOURS_SESSION,
        ),
  );
  return {
    url: calendarFeedUrl(token, clientLocale(), window.location.origin),
  };
}

export function getPersonalCalendarLink() {
  return calendarLink("get", PERSONAL);
}

export function resetPersonalCalendarLink() {
  return calendarLink("post", `${PERSONAL}/reset`);
}

export function getCourseCalendarLink(courseId: string) {
  return calendarLink("get", coursePath(courseId));
}

/** 403 for a student: the whole course shares the link. */
export function resetCourseCalendarLink(courseId: string) {
  return calendarLink("post", `${coursePath(courseId)}/reset`);
}
