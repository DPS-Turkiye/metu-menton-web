import type {
  IskurApplications,
  IskurDocumentSlot,
  IskurOnboarding,
  IskurOnboardingInput,
  IskurScheduleRange,
  IskurTeamReveal,
} from "@/interfaces/iskur-onboarding";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import { UPLOAD_TIMEOUT_MS } from "@/lib/http-client";

const ONBOARDING = "/api/iskur/onboarding";

const coordinatorBase = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/iskur`;

export async function getIskurOnboarding() {
  return requireSuccess(await backendHttp.get<IskurOnboarding>(ONBOARDING));
}

export async function saveIskurOnboardingDraft(input: IskurOnboardingInput) {
  return requireSuccess(
    await backendHttp.put<IskurOnboarding>(ONBOARDING, input),
  );
}

export async function submitIskurOnboarding(input: IskurOnboardingInput) {
  return requireSuccess(
    await backendHttp.post<IskurOnboarding>(`${ONBOARDING}/submit`, input),
  );
}

/** Through this app's route, which checks the file before it reaches the backend; ODTÜ has no edge body limit. */
export async function uploadIskurOnboardingDocument(
  slot: IskurDocumentSlot,
  file: File,
) {
  const data = new FormData();
  data.set("file", file);
  return requireSuccess(
    await backendHttp.post<IskurOnboarding>(
      `${ONBOARDING}/documents/${encodeURIComponent(slot)}`,
      data,
      { timeout: UPLOAD_TIMEOUT_MS },
    ),
  );
}

export async function removeIskurOnboardingDocument(slot: IskurDocumentSlot) {
  return requireSuccess(
    await backendHttp.delete<IskurOnboarding>(
      `${ONBOARDING}/documents/${encodeURIComponent(slot)}`,
    ),
  );
}

/** A placed intern's new day and hour distribution; the weekly total stays the placement's. */
export async function changeIskurSchedule(schedule: IskurScheduleRange[]) {
  return requireSuccess(
    await backendHttp.put<IskurOnboarding>(`${ONBOARDING}/schedule`, {
      schedule,
    }),
  );
}

/** Asks the placed intern's coordinators for another number of work days a week. */
export async function askIskurDayCount(weeklyDays: number) {
  requireSuccess(
    await backendHttp.post<void>(`${ONBOARDING}/day-count-request`, {
      weeklyDays,
    }),
  );
}

export async function getIskurTeamReveal() {
  return requireSuccess(
    await backendHttp.get<IskurTeamReveal>("/api/iskur/me"),
  );
}

export async function getIskurApplications(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurApplications>(
      `${coordinatorBase(programId)}/applications`,
    ),
  );
}

/** Saves an intern's CV or transcript for the program's coordinator; the backend sends it as an attachment. */
export function downloadIskurApplicationDocument(
  programId: string,
  userId: string,
  slot: IskurDocumentSlot,
  fallbackName: string,
) {
  return downloadBackendFile(
    `${coordinatorBase(programId)}/applications/${encodeURIComponent(userId)}/documents/${encodeURIComponent(slot)}`,
    {},
    fallbackName,
  );
}

export async function replaceIskurUnitSkills(
  programId: string,
  unitId: string,
  names: string[],
) {
  return requireSuccess(
    await backendHttp.put<IskurApplications>(
      `${coordinatorBase(programId)}/units/${encodeURIComponent(unitId)}/skills`,
      { names },
    ),
  );
}
