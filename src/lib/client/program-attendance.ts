import type {
  AttendanceExport,
  AttendanceRange,
  AttendanceStatus,
  ProgramAttendanceReport,
} from "@/interfaces/program-attendance";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import { attendanceExportFilename } from "@/lib/report-export";

const MINE = "/api/programs/mine/attendance";

function reportUrl(programId: string) {
  return `/api/coordinator/programs/${encodeURIComponent(programId)}/attendance`;
}

export async function getMyAttendance() {
  return requireSuccess(await backendHttp.get<AttendanceStatus>(MINE));
}

export async function checkInMyAttendance(week: number) {
  return requireSuccess(
    await backendHttp.post<AttendanceStatus>(MINE, { week }),
  );
}

export async function getProgramAttendance(
  programId: string,
  range: AttendanceRange,
) {
  return requireSuccess(
    await backendHttp.get<ProgramAttendanceReport>(reportUrl(programId), {
      params: range ?? undefined,
    }),
  );
}

/** Fetches the attendance file for the range (the whole program without one) and saves it. */
export async function downloadProgramAttendance(
  programId: string,
  { range, format }: AttendanceExport,
) {
  await downloadBackendFile(
    `${reportUrl(programId)}/export`,
    { ...range, format },
    attendanceExportFilename(range, format),
  );
}
