import type { IskurWorkspace } from "@/interfaces/iskur-workspace";
import {
  PeerReportKind,
  type PeerReviewedReport,
  type PeerReviewQueueItem,
} from "@/interfaces/peer-report-review";
import { PeerReportStatus } from "@/interfaces/peer-reports";
import {
  ALL_UNITS,
  ReviewStatusFilter,
  type ReviewUnit,
  type ReviewUnitGroup,
} from "@/types/peer-report-review";

/** The kind as the report's URL writes it: /peer-reports/weekly/<id>. */
const SLUG_OF_KIND: Record<PeerReportKind, string> = {
  [PeerReportKind.Meeting]: "meeting",
  [PeerReportKind.Daily]: "daily",
  [PeerReportKind.Weekly]: "weekly",
};

export function kindFromSlug(slug: string): PeerReportKind | null {
  const kind = Object.values(PeerReportKind).find(
    (candidate) => SLUG_OF_KIND[candidate] === slug,
  );
  return kind ?? null;
}

export function peerReportsHref(programId: string) {
  return `/coordinator/programs/${encodeURIComponent(programId)}/peer-reports`;
}

export function peerReportHref(
  programId: string,
  kind: PeerReportKind,
  reportId: string,
) {
  return `${peerReportsHref(programId)}/${SLUG_OF_KIND[kind]}/${encodeURIComponent(reportId)}`;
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
  return (
    item.kind === PeerReportKind.Weekly &&
    item.status === PeerReportStatus.InReview
  );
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

/** Whether the coordinator can still decide on this report: a weekly summary that is in review. */
export function canDecide(report: PeerReviewedReport) {
  return (
    report.kind === PeerReportKind.Weekly &&
    report.weekly?.status === PeerReportStatus.InReview
  );
}

export type ReviewedFacts = {
  status: PeerReportStatus | null;
  day: string | null;
  submittedAt: string | null;
  revisionNote: string | null;
};

const NO_FACTS: ReviewedFacts = {
  status: null,
  day: null,
  submittedAt: null,
  revisionNote: null,
};

/** What the header shows for any kind: the body that is set gives its status, day, sending time and note. */
export function reviewedFacts(report: PeerReviewedReport): ReviewedFacts {
  const { meeting, daily, weekly } = report;
  if (report.kind === PeerReportKind.Meeting && meeting) {
    return {
      status: meeting.status,
      day: meeting.scheduledAt,
      submittedAt: meeting.submittedAt,
      revisionNote: meeting.revisionNote,
    };
  }
  if (report.kind === PeerReportKind.Daily && daily) {
    return {
      status: daily.status,
      day: daily.date,
      submittedAt: daily.submittedAt,
      revisionNote: daily.revisionNote,
    };
  }
  if (report.kind === PeerReportKind.Weekly && weekly) {
    return {
      status: weekly.status,
      day: weekly.weekStart,
      submittedAt: weekly.submittedAt,
      revisionNote: weekly.revisionNote,
    };
  }
  return NO_FACTS;
}
