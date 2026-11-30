import {
  PeerReportKind,
  type PeerReviewedReport,
  type PeerReviewQueueItem,
} from "@/interfaces/peer-report-review";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/** The coordinator's side of the peer-mentor reports; the backend decides which programs the caller reviews. */
const BASE = "/api/peer-mentoring/reports/review";

const PATH_OF_KIND: Record<PeerReportKind, string> = {
  [PeerReportKind.Meeting]: "meetings",
  [PeerReportKind.Daily]: "days",
  [PeerReportKind.Weekly]: "weeks",
};

function weekPath(reportId: string) {
  return `${BASE}/weeks/${encodeURIComponent(reportId)}`;
}

/** The program's sent peer-mentor reports, every status; the screen filters them. */
export async function getPeerReviewQueue(
  programId: string,
): Promise<PeerReviewQueueItem[]> {
  return requireSuccess(
    await backendHttp.get<PeerReviewQueueItem[]>(BASE, {
      params: { programId },
    }),
  );
}

export async function getPeerReviewedReport(
  kind: PeerReportKind,
  reportId: string,
): Promise<PeerReviewedReport> {
  return requireSuccess(
    await backendHttp.get<PeerReviewedReport>(
      `${BASE}/${PATH_OF_KIND[kind]}/${encodeURIComponent(reportId)}`,
    ),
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
