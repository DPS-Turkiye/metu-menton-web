import type {
  PeerDailyReport,
  PeerMeetingReport,
  PeerReportStatus,
  PeerWeeklyReport,
} from "@/interfaces/peer-reports";

/** The three report levels a coordinator reads; mirrors the backend's PeerReportKind. */
export enum PeerReportKind {
  Meeting = "MEETING",
  Daily = "DAILY",
  Weekly = "WEEKLY",
}

/**
 * One sent report in the coordinator's review list. `day` is the meeting's day, the report's day or the week's Monday;
 * the mentee and the support flag come with meeting reports only.
 */
export type PeerReviewQueueItem = {
  kind: PeerReportKind;
  id: string;
  programId: string;
  mentorId: string;
  mentorName: string | null;
  day: string;
  menteeId: string | null;
  menteeName: string | null;
  coordinatorSupportNeeded: boolean | null;
  status: PeerReportStatus;
  submittedAt: string;
};

/** A sent report as its program's coordinator reads it: exactly one of the three bodies is set, by `kind`. */
export type PeerReviewedReport = {
  kind: PeerReportKind;
  id: string;
  programId: string;
  mentor: { id: string; fullName: string };
  meeting: PeerMeetingReport | null;
  daily: PeerDailyReport | null;
  weekly: PeerWeeklyReport | null;
};

/** "Revizyon iste": what the mentor should change, up to the backend's 2000 characters. */
export const PEER_REVISION_NOTE_MAX = 2000;
