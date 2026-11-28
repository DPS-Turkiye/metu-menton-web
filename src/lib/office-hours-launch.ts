/** The error code the backend's Office Hours endpoints answer with while the feature is still coming soon. */
export const OFFICE_HOURS_COMING_SOON = "OFFICE_HOURS_COMING_SOON";

/**
 * OFFICE_HOURS_ENABLED: only `true` opens Office Hours. Unset, blank or anything else keeps it "coming soon", so a
 * deployment that never sets it stays closed until the academicians can sign in (ODTÜ CAS).
 */
export function parseOfficeHoursEnabled(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}
