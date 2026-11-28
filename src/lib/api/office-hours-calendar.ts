import axios from "axios";
import "server-only";

import { getBackendUrl } from "@/lib/const";
import type { Locale } from "@/lib/i18n";
import type { BackendResponse } from "@/lib/server/api-response";

/**
 * The iCalendar text behind a link, as it is; 404 for an unknown or reset one. Moodle fetches the link from its own
 * server with no session, so it stays a route of this app; the backend path is public, since the link's token is
 * the only proof, and no credential goes with it.
 */
export async function fetchCalendarFeed(
  token: string,
  locale: Locale,
): Promise<BackendResponse<string>> {
  const response = await axios.get<string>(
    `${getBackendUrl()}/api/office-hours/calendar-feeds/${encodeURIComponent(token)}`,
    {
      params: { lang: locale },
      responseType: "text",
      headers: { Accept: "text/calendar" },
      timeout: 15000,
      validateStatus: () => true,
    },
  );
  return {
    data: response.data,
    headers: response.headers,
    status: response.status,
  };
}
