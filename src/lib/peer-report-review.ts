import type { IskurWorkspace } from "@/interfaces/iskur-workspace";
import type {
  PeerReviewedReport,
  PeerReviewQueueItem,
} from "@/interfaces/peer-report-review";
import {
  PeerReportStatus,
  type PeerWeeklyReport,
} from "@/interfaces/peer-reports";
import { isConflictError } from "@/lib/client/api";
import {
  ALL_UNITS,
  ReviewStatusFilter,
  type ReviewUnit,
  type ReviewUnitGroup,
} from "@/types/peer-report-review";

/**
 * The statuses a sent weekly summary can show. The backend lists one status per call (in review when none is
 * given), so the list asks for each and joins them.
 */
export const REVIEW_LIST_STATUSES = [
  PeerReportStatus.InReview,
  PeerReportStatus.Approved,
  PeerReportStatus.RevisionRequested,
] as const;

export function peerReportsHref(programId: string) {
  return `/coordinator/programs/${encodeURIComponent(programId)}/peer-reports`;
}

export function peerWeeklyReportHref(programId: string, reportId: string) {
  return `${peerReportsHref(programId)}/weekly/${encodeURIComponent(reportId)}`;
}

export function peerMeetingReportHref(programId: string, reportId: string) {
  return `${peerReportsHref(programId)}/meetings/${encodeURIComponent(reportId)}`;
}

/** Program raporu, where Görüşmeler lists the sessions a meeting report is opened from. */
export function programReportHref(programId: string) {
  return `/coordinator/programs/${encodeURIComponent(programId)}/report`;
}

/** The meeting report of the program's own, or null when it is another program's (or not a meeting report). */
export function meetingOfProgram(
  report: PeerReviewedReport | null,
  programId: string,
) {
  if (!report?.meeting || report.programId !== programId) return null;
  return report.meeting;
}

type PlacedUnit = ReviewUnit & { sortOrder: number };

/** Each placed intern's unit, as the İŞKUR workspace places them today. */
export function unitsByMentor(workspace: IskurWorkspace | null) {
  const units = new Map<string, PlacedUnit>();
  for (const unit of workspace?.units ?? []) {
    const placed = { id: unit.id, name: unit.name, sortOrder: unit.sortOrder };
    for (const team of unit.teams) {
      for (const person of team.people) units.set(person.userId, placed);
    }
  }
  return units;
}

const STATUS_OF_FILTER: Record<ReviewStatusFilter, PeerReportStatus | null> = {
  [ReviewStatusFilter.All]: null,
  [ReviewStatusFilter.InReview]: PeerReportStatus.InReview,
  [ReviewStatusFilter.RevisionRequested]: PeerReportStatus.RevisionRequested,
  [ReviewStatusFilter.Approved]: PeerReportStatus.Approved,
};

function matchesStatus(item: PeerReviewQueueItem, filter: ReviewStatusFilter) {
  const status = STATUS_OF_FILTER[filter];
  return status === null || item.status === status;
}

function waitingCount(items: PeerReviewQueueItem[]) {
  return items.filter(isWaitingWeek).length;
}

/** A weekly summary nobody decided on yet: the only report a coordinator approves or sends back. */
export function isWaitingWeek(item: PeerReviewQueueItem) {
  return item.status === PeerReportStatus.InReview;
}

/**
 * Whether the coordinator can open the week. One sent back is the mentor's again: the backend answers 404 for it
 * until the mentor sends it anew.
 */
export function isReadableWeek(item: PeerReviewQueueItem) {
  return item.status !== PeerReportStatus.RevisionRequested;
}

/**
 * The list by İŞKUR unit, in the units' own order, with mentors who have no unit last; newest first inside a unit.
 * Empty groups are left out, so a filter that matches nothing gives an empty list.
 */
export function groupReviewQueue(
  items: PeerReviewQueueItem[],
  workspace: IskurWorkspace | null,
  filter: { status: ReviewStatusFilter; unitId: string },
): ReviewUnitGroup[] {
  const placed = unitsByMentor(workspace);
  const groups = new Map<string | null, ReviewUnitGroup>();
  const order = new Map<string | null, number>();
  for (const item of items) {
    if (!matchesStatus(item, filter.status)) continue;
    const unit = placed.get(item.mentorId) ?? null;
    const unitId = unit?.id ?? null;
    if (filter.unitId !== ALL_UNITS && filter.unitId !== unitId) continue;
    const group = groups.get(unitId) ?? {
      unit: unit && { id: unit.id, name: unit.name },
      items: [],
      waiting: 0,
    };
    group.items.push(item);
    groups.set(unitId, group);
    order.set(unitId, unit?.sortOrder ?? Number.MAX_SAFE_INTEGER);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (order.get(a) ?? 0) - (order.get(b) ?? 0))
    .map(([, group]) => {
      const sorted = [...group.items].sort((a, b) =>
        b.submittedAt.localeCompare(a.submittedAt),
      );
      return { ...group, items: sorted, waiting: waitingCount(sorted) };
    });
}

/** The units the dropdown offers: the workspace's, in its order, whether or not they have reports yet. */
export function reviewUnits(workspace: IskurWorkspace | null): ReviewUnit[] {
  return [...(workspace?.units ?? [])]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ id, name }) => ({ id, name }));
}

/**
 * The week, if it belongs to the program whose frame shows it. A coordinator of two programs could otherwise open
 * one program's report inside the other's page.
 */
export function weekOfProgram(
  report: PeerReviewedReport | null,
  programId: string,
) {
  if (!report?.weekly || report.programId !== programId) return null;
  return report.weekly;
}

/** Whether the coordinator can still decide on the week: only while it is in review. */
export function canDecide(week: PeerWeeklyReport | null) {
  return week?.status === PeerReportStatus.InReview;
}

/** A 409 on a decision: another coordinator, or the seven-day auto approval, decided the week first. */
export function isAlreadyDecided(error: unknown) {
  return isConflictError(error);
}
