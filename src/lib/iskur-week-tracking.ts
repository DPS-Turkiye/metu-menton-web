import {
  IskurWeekTrackingState,
  type IskurTrackedWeek,
  type IskurWeekTrackingRow,
} from "@/interfaces/iskur-weeks";
import { iskurWorkspaceHref } from "@/lib/iskur-support-activities";

/** Query-key prefixes for the coordinators' weekly-log table and the home box. */
export const ISKUR_WEEK_TRACKING_KEY = "iskur-week-tracking";
export const ISKUR_WEEK_SUMMARY_KEY = "iskur-week-summary";

/** The table's anchor on the İŞKUR tab, so the home box lands on it. */
export const ISKUR_WEEK_TRACKING_ANCHOR = "haftalik-kayitlar";

export function iskurWeekTrackingHref(programId: string) {
  return `${iskurWorkspaceHref(programId)}#${ISKUR_WEEK_TRACKING_ANCHOR}`;
}

export interface IskurWeekTrackingFilter {
  /** null: every team. */
  teamId: string | null;
  /** null: every leader; otherwise the leader and the people whose week they review. */
  leaderId: string | null;
  problemsOnly: boolean;
}

export const NO_TRACKING_FILTER: IskurWeekTrackingFilter = {
  teamId: null,
  leaderId: null,
  problemsOnly: false,
};

/** A sent week that has waited at least the allowed days. */
export function isLate(week: IskurTrackedWeek, waitDays: number) {
  return (
    week.state === IskurWeekTrackingState.Waiting &&
    week.waitingDays >= waitDays
  );
}

/** Where only the week is decided, no day waits or is approved, and a missed day holds nothing up. */
function missedDailyDays({ days }: IskurTrackedWeek) {
  return days != null && days.missed > 0 && days.waiting + days.approved > 0;
}

/**
 * Whether a week needs the coordinator's eye: late, sent back, rejected or objected to; and, for last week only, not
 * sent at all (this week is still under way, so an unsent one is normal). A daily program's finished week with an
 * unsent day counts as not sent, like in the home box's number.
 */
export function weekNeedsAttention(
  week: IskurTrackedWeek,
  waitDays: number,
  finished: boolean,
) {
  if (finished && missedDailyDays(week)) return true;
  switch (week.state) {
    case IskurWeekTrackingState.NotSent:
      return finished;
    case IskurWeekTrackingState.Waiting:
      return isLate(week, waitDays);
    case IskurWeekTrackingState.RevisionRequested:
    case IskurWeekTrackingState.Rejected:
      return true;
    case IskurWeekTrackingState.Approved:
    case IskurWeekTrackingState.NotExpected:
      return week.objected;
  }
}

export function rowNeedsAttention(row: IskurWeekTrackingRow, waitDays: number) {
  return (
    weekNeedsAttention(row.lastWeek, waitDays, true) ||
    weekNeedsAttention(row.thisWeek, waitDays, false)
  );
}

/** The rows the filters keep, in the order the backend sent them. */
export function filterTrackingRows(
  rows: readonly IskurWeekTrackingRow[],
  filter: IskurWeekTrackingFilter,
  waitDays: number,
) {
  return rows.filter(
    (row) =>
      (filter.teamId === null || row.teamId === filter.teamId) &&
      (filter.leaderId === null ||
        row.userId === filter.leaderId ||
        row.reviewers.some(
          (reviewer) => reviewer.userId === filter.leaderId,
        )) &&
      (!filter.problemsOnly || rowNeedsAttention(row, waitDays)),
  );
}
