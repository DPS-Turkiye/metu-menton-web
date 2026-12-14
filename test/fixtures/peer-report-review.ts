import {
  PeerReportKind,
  type PeerReviewedReport,
  type PeerReviewQueueItem,
} from "@/interfaces/peer-report-review";
import { PeerReportStatus } from "@/interfaces/peer-reports";
import { weeklyReport } from "@test/fixtures/peer-weekly-report";

export const REVIEW_PROGRAM = "p1";
export const WEEKLY_ID = "8c5f0f0e-6a3e-4c55-9d2d-2a7c7b1f0a11";

/** A weekly summary Ayşe (placed in unit1 by iskurWorkspace()) sent on Monday 16 Nov, waiting for a decision. */
export function reviewQueueItem(
  overrides: Partial<PeerReviewQueueItem> = {},
): PeerReviewQueueItem {
  return {
    kind: PeerReportKind.Weekly,
    id: WEEKLY_ID,
    programId: REVIEW_PROGRAM,
    mentorId: "u-leader",
    mentorName: "Ayşe Yıldız",
    day: "2026-11-09",
    menteeId: null,
    menteeName: null,
    coordinatorSupportNeeded: null,
    status: PeerReportStatus.InReview,
    submittedAt: "2026-11-16T09:00:00Z",
    ...overrides,
  };
}

/** Ayşe's weekly summary as the coordinator reads it, in `status`. */
export function reviewedReport(
  status = PeerReportStatus.InReview,
  overrides: Partial<PeerReviewedReport> = {},
): PeerReviewedReport {
  return {
    kind: PeerReportKind.Weekly,
    id: WEEKLY_ID,
    programId: REVIEW_PROGRAM,
    mentor: { id: "u-leader", fullName: "Ayşe Yıldız" },
    meeting: null,
    daily: null,
    weekly: weeklyReport({
      id: WEEKLY_ID,
      status,
      editable: false,
      submittedAt: "2026-11-16T09:00:00Z",
      needsObserved: "Staj başvurusu kaygısı.",
      growth: "Açık uçlu sorular sordum.",
      nextWeekPlan: "Takip görüşmeleri.",
    }),
    ...overrides,
  };
}
