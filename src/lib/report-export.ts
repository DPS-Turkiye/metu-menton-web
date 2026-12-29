import type { AttendanceRange } from "@/interfaces/program-attendance";
import {
  SessionsExportFormat,
  SummaryExportFormat,
} from "@/interfaces/program-report";
import { Locale } from "@/lib/i18n";

function extension(format: SessionsExportFormat) {
  return format === SessionsExportFormat.Csv ? "csv" : "xlsx";
}

/** The name the backend gives the sessions file, for when its header cannot be read. */
export function sessionsExportFilename(
  range: { from: string; to: string },
  format: SessionsExportFormat,
) {
  return `gorusmeler-${range.from}-${range.to}.${extension(format)}`;
}

/** The name the backend gives the attendance file; "tum" for the whole program. */
export function attendanceExportFilename(
  range: AttendanceRange,
  format: SessionsExportFormat,
) {
  const days = range ? `${range.from}-${range.to}` : "tum";
  return `katilim-${days}.${extension(format)}`;
}

/** The name the backend gives the management summary, in the file's own language. */
export function summaryExportFilename(
  range: { from: string; to: string },
  language: Locale,
  format: SummaryExportFormat,
) {
  const name = language === Locale.En ? "management-summary" : "yonetim-ozeti";
  const ending = format === SummaryExportFormat.Pdf ? "pdf" : "xlsx";
  return `${name}-${range.from}-${range.to}.${ending}`;
}

/** The name the backend gives the detail list, in the file's own language. */
export function detailListFilename(
  range: { from: string; to: string },
  language: Locale,
) {
  const name = language === Locale.En ? "detail-list" : "detay-listesi";
  return `${name}-${range.from}-${range.to}.xlsx`;
}

/** The name the backend gives the peer sessions file. */
export function peerSessionsExportFilename(
  range: { from: string; to: string },
  format: SessionsExportFormat,
) {
  return `akran-gorusmeleri-${range.from}-${range.to}.${extension(format)}`;
}

/** The name the backend gives the participant statistics file for the given yyyy-mm-dd day. */
export function statisticsExportFilename(
  today: string,
  format: SessionsExportFormat,
) {
  return `istatistikler-${today}.${extension(format)}`;
}
