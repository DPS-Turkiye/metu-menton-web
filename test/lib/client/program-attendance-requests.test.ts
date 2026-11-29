import { beforeEach, describe, expect, it, vi } from "vitest";

import { SessionsExportFormat } from "@/interfaces/program-report";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import {
  checkInMyAttendance,
  downloadProgramAttendance,
  getMyAttendance,
  getProgramAttendance,
} from "@/lib/client/program-attendance";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/client/download", () => ({ downloadBackendFile: vi.fn() }));

// An id with a slash and a space proves the path segment is encoded.
const PROGRAM = "prog/1 a";
const P = "/api/coordinator/programs/prog%2F1%20a/attendance";
const RANGE = { from: "2026-11-09", to: "2026-11-12" };

const calls: ClientCall[] = [
  {
    title: "getMyAttendance reads the caller's own check-in",
    call: () => getMyAttendance(),
    method: "get",
    args: ["/api/programs/mine/attendance"],
  },
  {
    title: "checkInMyAttendance checks the caller in for a week",
    call: () => checkInMyAttendance(3),
    method: "post",
    args: ["/api/programs/mine/attendance", { week: 3 }],
  },
  {
    title: "getProgramAttendance sends the range as from and to",
    call: () => getProgramAttendance(PROGRAM, RANGE),
    method: "get",
    args: [P, { params: RANGE }],
  },
  {
    title: "getProgramAttendance covers the whole program without a range",
    call: () => getProgramAttendance(PROGRAM, null),
    method: "get",
    args: [P, { params: undefined }],
  },
];

describe("program attendance client", () => {
  beforeEach(() => vi.clearAllMocks());

  itSendsEachClientCall(calls, backendHttp);

  it("downloads the file for the range, named as the backend names it", async () => {
    await downloadProgramAttendance(PROGRAM, {
      range: RANGE,
      format: SessionsExportFormat.Csv,
    });
    expect(downloadBackendFile).toHaveBeenCalledWith(
      `${P}/export`,
      { ...RANGE, format: SessionsExportFormat.Csv },
      "katilim-2026-11-09-2026-11-12.csv",
    );
  });

  it("downloads the whole program's file without a range", async () => {
    await downloadProgramAttendance(PROGRAM, {
      range: null,
      format: SessionsExportFormat.Xlsx,
    });
    expect(downloadBackendFile).toHaveBeenCalledWith(
      `${P}/export`,
      { format: SessionsExportFormat.Xlsx },
      "katilim-tum.xlsx",
    );
  });
});
