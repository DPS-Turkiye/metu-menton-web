import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  SessionsExportFormat,
  SummaryExportFormat,
} from "@/interfaces/program-report";
import {
  ParticipantActivityFilter,
  ProgramParticipantRole,
} from "@/interfaces/program-statistics";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import {
  downloadDetailList,
  downloadManagementSummary,
  downloadProgramSessions,
  downloadProgramStatistics,
  getManagementSummary,
  getProgramMeetingFeedback,
  getProgramMeetingRatings,
  getProgramReport,
  getProgramSessions,
  getProgramStatistics,
} from "@/lib/client/program-report";
import { Locale } from "@/lib/i18n";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/client/download", () => ({ downloadBackendFile: vi.fn() }));

const P = "/api/coordinator/programs/prog%2F1";

const calls: ClientCall[] = [
  {
    title: "getManagementSummary asks for the days chosen",
    call: () =>
      getManagementSummary("prog/1", { from: "2026-12-01", to: "2026-12-31" }),
    method: "get",
    args: [
      `${P}/management-summary`,
      { params: { from: "2026-12-01", to: "2026-12-31" } },
    ],
  },
  {
    title: "getProgramReport reads the encoded program's report",
    call: () => getProgramReport("prog/1"),
    method: "get",
    args: [`${P}/report`],
  },
  {
    title: "getProgramMeetingRatings counts every held meeting without a day",
    call: () => getProgramMeetingRatings("prog/1", null),
    method: "get",
    args: [`${P}/meeting-ratings`, { params: undefined }],
  },
  {
    title: "getProgramMeetingRatings counts from the chosen day",
    call: () => getProgramMeetingRatings("prog/1", "2026-11-01"),
    method: "get",
    args: [`${P}/meeting-ratings`, { params: { from: "2026-11-01" } }],
  },
  {
    title: "getProgramMeetingFeedback asks for a page of twenty",
    call: () => getProgramMeetingFeedback("prog/1", { from: null, page: 2 }),
    method: "get",
    args: [`${P}/meeting-feedback`, { params: { page: 2, size: 20 } }],
  },
  {
    title: "getProgramMeetingFeedback narrows to the chosen day",
    call: () =>
      getProgramMeetingFeedback("prog/1", { from: "2026-11-01", page: 0 }),
    method: "get",
    args: [
      `${P}/meeting-feedback`,
      { params: { from: "2026-11-01", page: 0, size: 20 } },
    ],
  },
  {
    title: "getProgramSessions reads the chosen days",
    call: () => getProgramSessions("prog/1", "2026-11-01", "2026-11-30"),
    method: "get",
    args: [
      `${P}/sessions`,
      { params: { from: "2026-11-01", to: "2026-11-30" } },
    ],
  },
  {
    title: "getProgramStatistics reads the encoded program's statistics",
    call: () => getProgramStatistics("prog/1"),
    method: "get",
    args: [`${P}/statistics`],
  },
];

describe("program report client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  itSendsEachClientCall(calls, backendHttp);

  it("downloads the sessions file of the chosen days, named as the backend names it", async () => {
    await downloadProgramSessions("prog/1", {
      from: "2026-11-01",
      to: "2026-11-30",
      format: SessionsExportFormat.Xlsx,
    });

    expect(downloadBackendFile).toHaveBeenCalledWith(
      `${P}/sessions/export`,
      {
        from: "2026-11-01",
        to: "2026-11-30",
        format: SessionsExportFormat.Xlsx,
      },
      "gorusmeler-2026-11-01-2026-11-30.xlsx",
    );
  });

  it.each([
    [
      { language: Locale.Tr, format: SummaryExportFormat.Xlsx },
      { language: "TR", format: "XLSX" },
      "yonetim-ozeti-2026-12-01-2026-12-31.xlsx",
    ],
    [
      { language: Locale.En, format: SummaryExportFormat.Pdf },
      { language: "EN", format: "PDF" },
      "management-summary-2026-12-01-2026-12-31.pdf",
    ],
  ])(
    "downloads the management summary as asked, named as the backend names it",
    async (file, asked, name) => {
      const range = { from: "2026-12-01", to: "2026-12-31" };

      await downloadManagementSummary("prog/1", range, file);

      expect(downloadBackendFile).toHaveBeenCalledWith(
        `${P}/management-summary/export`,
        { ...range, ...asked },
        name,
      );
    },
  );

  it.each([
    [Locale.Tr, "TR", "detay-listesi-2026-12-01-2026-12-31.xlsx"],
    [Locale.En, "EN", "detail-list-2026-12-01-2026-12-31.xlsx"],
  ])(
    "downloads the detail list in %s, named as the backend names it",
    async (locale, language, name) => {
      const range = { from: "2026-12-01", to: "2026-12-31" };

      await downloadDetailList("prog/1", range, locale);

      expect(downloadBackendFile).toHaveBeenCalledWith(
        `${P}/management-detail/export`,
        { ...range, language },
        name,
      );
    },
  );

  it("downloads the statistics file named as the backend names it", async () => {
    await downloadProgramStatistics(
      "prog/1",
      SessionsExportFormat.Csv,
      {},
      "2026-12-11",
    );

    expect(downloadBackendFile).toHaveBeenCalledWith(
      `${P}/statistics/export`,
      { format: SessionsExportFormat.Csv },
      "istatistikler-2026-12-11.csv",
    );
  });

  it("sends the role and activity filter with the statistics download", async () => {
    await downloadProgramStatistics(
      "prog/1",
      SessionsExportFormat.Xlsx,
      {
        role: ProgramParticipantRole.PeerMentor,
        activity: ParticipantActivityFilter.NotGiving,
      },
      "2026-12-14",
    );

    expect(downloadBackendFile).toHaveBeenCalledWith(
      `${P}/statistics/export`,
      {
        role: ProgramParticipantRole.PeerMentor,
        activity: ParticipantActivityFilter.NotGiving,
        format: SessionsExportFormat.Xlsx,
      },
      "istatistikler-2026-12-14.xlsx",
    );
  });
});
