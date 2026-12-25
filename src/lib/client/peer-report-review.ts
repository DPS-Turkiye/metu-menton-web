import type {
  PeerReviewedReport,
  PeerReviewQueueItem,
} from "@/interfaces/peer-report-review";
import type { PeerReportStatus } from "@/interfaces/peer-reports";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/** The coordinator's side of the peer-mentor reports; the backend decides which programs the caller reviews. */
const BASE = "/api/peer-mentoring/reports/review";

function weekPath(reportId: string) {
  return `${BASE}/weeks/${encodeURIComponent(reportId)}`;
}

/**
 * The program's weekly summaries in one status. The status is always sent: without it the backend gives only the
 * ones in review.
 */
export async function getPeerReviewQueue(
  programId: string,
  status: PeerReportStatus,
): Promise<PeerReviewQueueItem[]> {
  return requireSuccess(
    await backendHttp.get<PeerReviewQueueItem[]>(BASE, {
      params: { programId, status },
    }),
  );
}

/** A sent meeting report; the backend opens it only once its week's summary is sent. */
export async function getPeerMeetingReport(
  reportId: string,
): Promise<PeerReviewedReport> {
  return requireSuccess(
    await backendHttp.get<PeerReviewedReport>(
      `${BASE}/meetings/${encodeURIComponent(reportId)}`,
    ),
  );
}

export async function getPeerWeeklyReport(
  reportId: string,
): Promise<PeerReviewedReport> {
  return requireSuccess(
    await backendHttp.get<PeerReviewedReport>(weekPath(reportId)),
  );
}

export async function approvePeerWeeklyReport(
  reportId: string,
): Promise<PeerReviewedReport> {
  return requireSuccess(
    await backendHttp.post<PeerReviewedReport>(`${weekPath(reportId)}/approve`),
  );
}

export async function requestPeerWeeklyRevision(
  reportId: string,
  note: string,
): Promise<PeerReviewedReport> {
  return requireSuccess(
    await backendHttp.post<PeerReviewedReport>(
      `${weekPath(reportId)}/revision`,
      { note },
    ),
  );
}
