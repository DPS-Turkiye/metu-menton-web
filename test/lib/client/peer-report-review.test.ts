import { describe, vi } from "vitest";

import { PeerReportStatus } from "@/interfaces/peer-reports";
import { backendHttp } from "@/lib/client/backend-http";
import {
  approvePeerWeeklyReport,
  getPeerReviewQueue,
  getPeerWeeklyReport,
  requestPeerWeeklyRevision,
} from "@/lib/client/peer-report-review";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const BASE = "/api/peer-mentoring/reports/review";

const calls: ClientCall[] = [
  {
    title:
      "getPeerReviewQueue always names the status, since the backend defaults to in review",
    call: () => getPeerReviewQueue("p 1", PeerReportStatus.RevisionRequested),
    method: "get",
    args: [
      BASE,
      {
        params: {
          programId: "p 1",
          status: PeerReportStatus.RevisionRequested,
        },
      },
    ],
  },
  {
    title: "getPeerWeeklyReport reads a weekly summary, escaping its id",
    call: () => getPeerWeeklyReport("w/1"),
    method: "get",
    args: [`${BASE}/weeks/w%2F1`],
  },
  {
    title: "approvePeerWeeklyReport approves the week, naming nobody",
    call: () => approvePeerWeeklyReport("w/1"),
    method: "post",
    args: [`${BASE}/weeks/w%2F1/approve`],
  },
  {
    title: "requestPeerWeeklyRevision sends only the note",
    call: () => requestPeerWeeklyRevision("w1", "Gelecek hafta planını yaz."),
    method: "post",
    args: [`${BASE}/weeks/w1/revision`, { note: "Gelecek hafta planını yaz." }],
  },
];

describe("peer report review client", () => {
  itSendsEachClientCall(calls, backendHttp);
});
