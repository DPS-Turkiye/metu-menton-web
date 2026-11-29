import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

export type OfficeHoursSession = { userId: string; fullName: string };

/**
 * Options for a call on the office-hours session (the LTI launch's cookie). Its 401 means the launch has ended, so
 * it must not start a Menton session from the tab's Firebase sign-in and retry, as other calls do.
 */
export const ON_OFFICE_HOURS_SESSION = { sessionRetried: true } as const;

let current: Promise<OfficeHoursSession> | null = null;

/**
 * Whose office hours these are: the person the LTI launch from Moodle signed in, read from the backend's own
 * office-hours session cookie once per page load. A failed read is not kept.
 */
export function officeHoursSession(): Promise<OfficeHoursSession> {
  current ??= backendHttp
    .get<OfficeHoursSession>(
      "/api/office-hours/session",
      ON_OFFICE_HOURS_SESSION,
    )
    .then(requireSuccess)
    .catch((error: unknown) => {
      current = null;
      throw error;
    });
  return current;
}

/** A path under the session's own person; the backend refuses any other. */
export async function officeHoursUserPath(suffix: string) {
  const { userId } = await officeHoursSession();
  return `/api/office-hours/users/${encodeURIComponent(userId)}/${suffix}`;
}
