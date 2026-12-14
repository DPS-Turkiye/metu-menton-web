import type { PeerReviewQueueItem } from "@/interfaces/peer-report-review";

/** The status chips above the coordinator's report list. */
export enum ReviewStatusFilter {
  All = "ALL",
  InReview = "IN_REVIEW",
  RevisionRequested = "REVISION_REQUESTED",
  Approved = "APPROVED",
}

/** The unit dropdown's "every unit" choice; a unit's own id otherwise. */
export const ALL_UNITS = "ALL";

export type ReviewUnit = { id: string; name: string };

/** One İŞKUR unit's sent reports; `unit` is null for mentors with no unit (not placed, or not İŞKUR interns). */
export type ReviewUnitGroup = {
  unit: ReviewUnit | null;
  items: PeerReviewQueueItem[];
  /** Weekly summaries waiting for a decision. */
  waiting: number;
};
