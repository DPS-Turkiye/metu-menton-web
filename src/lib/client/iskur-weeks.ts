import type {
  IskurLeaderQueue,
  IskurLeaderWeek,
  IskurSupportEntryInput,
  IskurWeek,
  IskurWeekDecisionInput,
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
