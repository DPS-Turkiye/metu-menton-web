/** The coordinator home's warnings ("Yardıma ihtiyacı olanlar"), as the backend names them. */
export enum CoordinatorWarningKind {
  InactiveStudent = "INACTIVE_STUDENT",
  NoShow = "NO_SHOW",
  IskurHoursBehind = "ISKUR_HOURS_BEHIND",
  UnansweredMessage = "UNANSWERED_MESSAGE",
}

/**
 * One warning line. `person` is whom the coordinator writes to: the student, or for an unanswered message the leader
 * who owes the reply. `threshold` is the program setting it was measured against (days, or a percentage for hours).
 * Inactive: `days` since the last sign of life. No-show: `count` sessions in the last 14 days, `days` since the latest,
 * `relatedName` its mentor. Hours: `loggedMinutes` of `targetMinutes` in the week of `weekStart`. Unanswered: `count`
 * messages in a row, the oldest `days` old, from `relatedName`, in `teamName`.
 */
export type CoordinatorWarning = {
  kind: CoordinatorWarningKind;
  programId: string;
  programName: string;
  subjectKey: string;
  person: { id: string; fullName: string };
  threshold: number;
  days: number;
  count: number;
  weekStart: string | null;
  loggedMinutes: number;
  targetMinutes: number;
  relatedName: string | null;
  teamName: string | null;
};

export type HandleCoordinatorWarningInput = {
  programId: string;
  kind: CoordinatorWarningKind;
  subjectKey: string;
};
