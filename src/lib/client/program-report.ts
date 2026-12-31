import type { AdminOverviewResponse } from "@/interfaces/admin-overview";
import type { PageResponse } from "@/interfaces/page-response";
import type {
  ManagementSummary,
  ProgramCancelledSessions,
  ProgramMeetingFeedback,
  ProgramMeetingRatings,
  ProgramPeerSessionDetail,
  ProgramPeerSessions,
  ProgramPeerSessionsFilter,
  ProgramSessions,
  SessionsExportFormat,
  SummaryExportFormat,
} from "@/interfaces/program-report";
import type {
  ProgramStatistics,
  ProgramStatisticsExportFilter,
} from "@/interfaces/program-statistics";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import type { Locale } from "@/lib/i18n";
import { peerSessionsQuery } from "@/lib/program-peer-sessions";
import {
  detailListFilename,
  peerSessionsExportFilename,
  sessionsExportFilename,
  statisticsExportFilename,
  summaryExportFilename,
} from "@/lib/report-export";
import { toTurkishDate } from "@/lib/turkey-time";

/** Meeting feedback rows a page, as the screen always showed them; the backend caps the size too. */
const MEETING_FEEDBACK_PAGE_SIZE = 20;

/** Peer sessions a page; the backend allows up to 100. */
const PEER_SESSIONS_PAGE_SIZE = 20;

function programUrl(programId: string) {
  return `/api/coordinator/programs/${encodeURIComponent(programId)}`;
}

export async function getProgramReport(programId: string) {
  return requireSuccess(
    await backendHttp.get<AdminOverviewResponse>(
      `${programUrl(programId)}/report`,
    ),
  );
}

export async function getProgramMeetingRatings(
  programId: string,
  from: string | null,
) {
  return requireSuccess(
    await backendHttp.get<ProgramMeetingRatings>(
      `${programUrl(programId)}/meeting-ratings`,
      { params: from ? { from } : undefined },
    ),
  );
}

export async function getProgramMeetingFeedback(
  programId: string,
  query: { from: string | null; page: number },
) {
  return requireSuccess(
    await backendHttp.get<PageResponse<ProgramMeetingFeedback>>(
      `${programUrl(programId)}/meeting-feedback`,
      {
        params: query.from
          ? {
              from: query.from,
              page: query.page,
              size: MEETING_FEEDBACK_PAGE_SIZE,
            }
          : { page: query.page, size: MEETING_FEEDBACK_PAGE_SIZE },
      },
    ),
  );
}

export async function getProgramSessions(
  programId: string,
  from: string,
  to: string,
) {
  return requireSuccess(
    await backendHttp.get<ProgramSessions>(
      `${programUrl(programId)}/sessions`,
      {
        params: { from, to },
      },
    ),
  );
}

/** The program's totals for the days, and for the month or semester before; no names in it. */
export async function getManagementSummary(
  programId: string,
  range: { from: string; to: string },
) {
  return requireSuccess(
    await backendHttp.get<ManagementSummary>(
      `${programUrl(programId)}/management-summary`,
      { params: { from: range.from, to: range.to } },
    ),
  );
}

/** Fetches the same totals as an Excel or PDF file in the given language and saves it. */
export async function downloadManagementSummary(
  programId: string,
  range: { from: string; to: string },
  file: { language: Locale; format: SummaryExportFormat },
) {
  await downloadBackendFile(
    `${programUrl(programId)}/management-summary/export`,
    {
      from: range.from,
      to: range.to,
      // The backend's enum names, not the frontend's locale codes.
      language: file.language.toUpperCase(),
      format: file.format,
    },
    summaryExportFilename(range, file.language, file.format),
  );
}

/** Fetches the Excel file with the names behind the totals and saves it. */
export async function downloadDetailList(
  programId: string,
  range: { from: string; to: string },
  language: Locale,
) {
  await downloadBackendFile(
    `${programUrl(programId)}/management-detail/export`,
    { from: range.from, to: range.to, language: language.toUpperCase() },
    detailListFilename(range, language),
  );
}

/** The program's meetings called off in the range, with who, when, why and the staff-only note. */
export async function getProgramCancelledSessions(
  programId: string,
  from: string,
  to: string,
) {
  return requireSuccess(
    await backendHttp.get<ProgramCancelledSessions>(
      `${programUrl(programId)}/cancelled-sessions`,
      { params: { from, to } },
    ),
  );
}

/** Fetches the sessions file for the range and saves it. */
export async function downloadProgramSessions(
  programId: string,
  range: { from: string; to: string; format: SessionsExportFormat },
) {
  await downloadBackendFile(
    `${programUrl(programId)}/sessions/export`,
    range,
    sessionsExportFilename(range, range.format),
  );
}

/** One session of the program, with where its meeting report stands for the caller. */
export async function getProgramPeerSession(
  programId: string,
  meetingId: string,
) {
  return requireSuccess(
    await backendHttp.get<ProgramPeerSessionDetail>(
      `${programUrl(programId)}/peer-sessions/${encodeURIComponent(meetingId)}`,
    ),
  );
}

/** One page of the program's peer sessions, with the filters set. */
export async function getProgramPeerSessions(
  programId: string,
  filter: ProgramPeerSessionsFilter,
  page: number,
) {
  return requireSuccess(
    await backendHttp.get<ProgramPeerSessions>(
      `${programUrl(programId)}/peer-sessions`,
      {
        params: {
          ...peerSessionsQuery(filter),
          page,
          size: PEER_SESSIONS_PAGE_SIZE,
        },
      },
    ),
  );
}

/** Fetches every peer session the filters match as one file and saves it. */
export async function downloadProgramPeerSessions(
  programId: string,
  filter: ProgramPeerSessionsFilter,
  format: SessionsExportFormat,
) {
  await downloadBackendFile(
    `${programUrl(programId)}/peer-sessions/export`,
    { ...peerSessionsQuery(filter), format },
    peerSessionsExportFilename(filter, format),
  );
}

/** Per-participant activity statistics for a peer-mentoring program. */
export async function getProgramStatistics(programId: string) {
  return requireSuccess(
    await backendHttp.get<ProgramStatistics>(
      `${programUrl(programId)}/statistics`,
    ),
  );
}

/** Fetches the participant statistics file (XLSX or CSV), narrowed by `filter` (see `statisticsExportFilter`), and saves it. */
export async function downloadProgramStatistics(
  programId: string,
  format: SessionsExportFormat,
  filter: ProgramStatisticsExportFilter = {},
  today = toTurkishDate(new Date()),
) {
  await downloadBackendFile(
    `${programUrl(programId)}/statistics/export`,
    { ...filter, format },
    statisticsExportFilename(today, format),
  );
}
