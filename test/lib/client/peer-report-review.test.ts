import { describe, vi } from "vitest";

import { PeerReportKind } from "@/interfaces/peer-report-review";
import { backendHttp } from "@/lib/client/backend-http";
import {
  approvePeerWeeklyReport,
  getPeerReviewedReport,
  getPeerReviewQueue,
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
    title: "getPeerReviewQueue reads one program's sent reports",
    call: () => getPeerReviewQueue("p 1"),
    method: "get",
    args: [BASE, { params: { programId: "p 1" } }],
  },
  {
    title: "getPeerReviewedReport reads a meeting report, escaping its id",
    call: () => getPeerReviewedReport(PeerReportKind.Meeting, "r/1"),
    method: "get",
    args: [`${BASE}/meetings/r%2F1`],
  },
  {
    title: "getPeerReviewedReport reads a daily report",
    call: () => getPeerReviewedReport(PeerReportKind.Daily, "d1"),
    method: "get",
    args: [`${BASE}/days/d1`],
  },
  {
    title: "getPeerReviewedReport reads a weekly summary",
    call: () => getPeerReviewedReport(PeerReportKind.Weekly, "w1"),
    method: "get",
    args: [`${BASE}/weeks/w1`],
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
