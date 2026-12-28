import type {
  IskurDayDecisionInput,
  IskurLeaderQueue,
  IskurLeaderWeek,
  IskurReportFrequency,
  IskurReportFrequencySetting,
  IskurSupportEntryInput,
  IskurWeek,
  IskurWeekDecisionInput,
  IskurWeekSummary,
  IskurWeekTracking,
  IskurWorkEntryInput,
} from "@/interfaces/iskur-weeks";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const week = (weekStart: string) =>
  `/api/iskur/week/${encodeURIComponent(weekStart)}`;
const query = (weekStart: string | null) =>
  weekStart ? `?weekStart=${encodeURIComponent(weekStart)}` : "";
const fallback = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/iskur/weeks`;

export async function getIskurWeek(weekStart: string | null) {
  return requireSuccess(
    await backendHttp.get<IskurWeek>(`/api/iskur/week${query(weekStart)}`),
  );
}

export async function saveIskurWeekEntries(
  weekStart: string,
  entries: IskurWorkEntryInput[],
) {
  return requireSuccess(
    await backendHttp.put<IskurWeek>(`${week(weekStart)}/entries`, { entries }),
  );
}

export async function addIskurSupportEntry(
  weekStart: string,
  input: IskurSupportEntryInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurWeek>(
      `${week(weekStart)}/support-activity`,
      input,
    ),
  );
}

export async function submitIskurWeek(weekStart: string) {
  return requireSuccess(
    await backendHttp.post<IskurWeek>(`${week(weekStart)}/submit`),
  );
}

export async function objectToIskurWeek(weekStart: string, objection: string) {
  return requireSuccess(
    await backendHttp.post<IskurWeek>(`${week(weekStart)}/objection`, {
      objection,
    }),
  );
}

const day = (weekStart: string, date: string) =>
  `${week(weekStart)}/days/${encodeURIComponent(date)}`;

export async function submitIskurDay(weekStart: string, date: string) {
  return requireSuccess(
    await backendHttp.post<IskurWeek>(`${day(weekStart, date)}/submit`),
  );
}

export async function objectToIskurDay(
  weekStart: string,
  date: string,
  objection: string,
) {
  return requireSuccess(
    await backendHttp.post<IskurWeek>(`${day(weekStart, date)}/objection`, {
      objection,
    }),
  );
}

export async function getIskurLeaderQueue(weekStart: string | null) {
  return requireSuccess(
    await backendHttp.get<IskurLeaderQueue>(
      `/api/iskur/leader/weeks${query(weekStart)}`,
    ),
  );
}

export async function getIskurLeaderWeek(weekId: string) {
  return requireSuccess(
    await backendHttp.get<IskurLeaderWeek>(
      `/api/iskur/leader/weeks/${encodeURIComponent(weekId)}`,
    ),
  );
}

export async function decideIskurLeaderWeek(
  weekId: string,
  input: IskurWeekDecisionInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurLeaderWeek>(
      `/api/iskur/leader/weeks/${encodeURIComponent(weekId)}/decision`,
      input,
    ),
  );
}

export async function decideIskurLeaderDays(
  weekId: string,
  input: IskurDayDecisionInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurLeaderWeek>(
      `/api/iskur/leader/weeks/${encodeURIComponent(weekId)}/days/decision`,
      input,
    ),
  );
}

export async function getIskurFallbackQueue(
  programId: string,
  weekStart: string | null,
) {
  return requireSuccess(
    await backendHttp.get<IskurLeaderQueue>(
      `${fallback(programId)}${query(weekStart)}`,
    ),
  );
}

export async function getIskurFallbackWeek(programId: string, weekId: string) {
  return requireSuccess(
    await backendHttp.get<IskurLeaderWeek>(
      `${fallback(programId)}/${encodeURIComponent(weekId)}`,
    ),
  );
}

export async function decideIskurFallbackWeek(
  programId: string,
  weekId: string,
  input: IskurWeekDecisionInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurLeaderWeek>(
      `${fallback(programId)}/${encodeURIComponent(weekId)}/decision`,
      input,
    ),
  );
}

export async function decideIskurFallbackDays(
  programId: string,
  weekId: string,
  input: IskurDayDecisionInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurLeaderWeek>(
      `${fallback(programId)}/${encodeURIComponent(weekId)}/days/decision`,
      input,
    ),
  );
}

export async function getIskurReportFrequency(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurReportFrequencySetting>(
      `${fallback(programId)}/frequency`,
    ),
  );
}

/** Starts next Monday; choosing the current option drops a change that waits. */
export async function setIskurReportFrequency(
  programId: string,
  frequency: IskurReportFrequency,
) {
  return requireSuccess(
    await backendHttp.put<IskurReportFrequencySetting>(
      `${fallback(programId)}/frequency`,
      { frequency },
    ),
  );
}

/** The İŞKUR tab's weekly-log table: every placed intern's this week and last week. */
export async function getIskurWeekTracking(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurWeekTracking>(`${fallback(programId)}/tracking`),
  );
}

/** The coordinator home's İŞKUR box, for every program the caller runs or only `programId`. */
export async function getIskurWeekSummary(programId: string | null) {
  const scope = programId ? `?programId=${encodeURIComponent(programId)}` : "";
  return requireSuccess(
    await backendHttp.get<IskurWeekSummary[]>(
      `/api/coordinator/iskur/weeks/summary${scope}`,
    ),
  );
}
