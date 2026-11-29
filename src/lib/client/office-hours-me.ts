import type {
  AcademicianAvailability,
  UpdateAcademicianAvailabilityPayload,
} from "@/interfaces/academician-office-hours";
import type {
  OfficeHoursAcademicianMeeting,
  OfficeHoursAffectedItem,
  OfficeHoursAlternativeInput,
  OfficeHoursAnswerInput,
  OfficeHoursAvailabilityImpact,
  OfficeHoursInboxRequest,
  OfficeHoursListedAcademician,
  OfficeHoursProfile,
  OfficeHoursRequestInput,
  OfficeHoursStudentRequest,
  OfficeHoursTimeRange,
} from "@/interfaces/office-hours-me";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import {
  toBackendPayload,
  toEditorSettings,
} from "@/lib/office-hours-availability";

// Office hours for the signed-in Menton account (ODTÜ edition), on the backend's own session.
const BASE = "/api/office-hours/me";

/** The backend's name for the capacity; the availability editor shares the mentor shape (menteeCapacity). */
type BackendAvailability = Omit<AcademicianAvailability, "menteeCapacity"> & {
  studentCapacity: number | null;
};

export async function getMyOfficeHoursAvailability(): Promise<AcademicianAvailability> {
  return toEditorSettings(
    requireSuccess(
      await backendHttp.get<BackendAvailability>(`${BASE}/availability`),
    ),
  );
}

/** Sent with a save: what the academician was shown (FR-OH-29). Left out, the backend checks nothing. */
type AvailabilitySave = UpdateAcademicianAvailabilityPayload & {
  confirmedAffected?: OfficeHoursAffectedItem[];
};

export async function previewMyOfficeHoursAvailability(
  payload: UpdateAcademicianAvailabilityPayload,
) {
  return requireSuccess(
    await backendHttp.post<OfficeHoursAvailabilityImpact>(
      `${BASE}/availability/preview`,
      toBackendPayload(payload),
    ),
  );
}

export async function saveMyOfficeHoursAvailability(
  payload: AvailabilitySave,
): Promise<AcademicianAvailability> {
  return toEditorSettings(
    requireSuccess(
      await backendHttp.put<BackendAvailability>(
        `${BASE}/availability`,
        toBackendPayload(payload),
      ),
    ),
  );
}

export async function getMyOfficeHoursProfile() {
  return requireSuccess(
    await backendHttp.get<OfficeHoursProfile>(`${BASE}/profile`),
  );
}

export async function saveMyOfficeHoursProfile(profile: OfficeHoursProfile) {
  return requireSuccess(
    await backendHttp.put<OfficeHoursProfile>(`${BASE}/profile`, profile),
  );
}

export async function getOfficeHoursInbox() {
  return requireSuccess(
    await backendHttp.get<OfficeHoursInboxRequest[]>(`${BASE}/inbox`),
  );
}

export async function answerOfficeHoursRequest(
  requestId: string,
  answer: OfficeHoursAnswerInput,
) {
  return requireSuccess(
    await backendHttp.post<OfficeHoursInboxRequest>(
      `${BASE}/requests/${encodeURIComponent(requestId)}/decision`,
      answer,
    ),
  );
}

export async function cancelOfficeHoursMeeting(
  requestId: string,
  reason: string | null,
) {
  requireSuccess(
    await backendHttp.post<void>(
      `${BASE}/requests/${encodeURIComponent(requestId)}/cancel`,
      { reason },
    ),
  );
}

export async function getAcademicianOfficeHoursMeetings() {
  return requireSuccess(
    await backendHttp.get<OfficeHoursAcademicianMeeting[]>(`${BASE}/meetings`),
  );
}

export async function getListedAcademicians() {
  return requireSuccess(
    await backendHttp.get<OfficeHoursListedAcademician[]>(
      `${BASE}/academicians`,
    ),
  );
}

export async function getListedAcademician(academicianId: string) {
  return requireSuccess(
    await backendHttp.get<OfficeHoursListedAcademician>(
      `${BASE}/academicians/${encodeURIComponent(academicianId)}`,
    ),
  );
}

export async function getAcademicianOpenSlots(academicianId: string) {
  return requireSuccess(
    await backendHttp.get<OfficeHoursTimeRange[]>(
      `${BASE}/academicians/${encodeURIComponent(academicianId)}/slots`,
    ),
  );
}

export async function sendOfficeHoursRequest(input: OfficeHoursRequestInput) {
  return requireSuccess(
    await backendHttp.post<OfficeHoursStudentRequest>(
      `${BASE}/requests`,
      input,
    ),
  );
}

export async function getMyOfficeHoursRequests() {
  return requireSuccess(
    await backendHttp.get<OfficeHoursStudentRequest[]>(`${BASE}/appointments`),
  );
}

export async function answerOfficeHoursAlternative(
  requestId: string,
  answer: OfficeHoursAlternativeInput,
) {
  return requireSuccess(
    await backendHttp.post<OfficeHoursStudentRequest>(
      `${BASE}/requests/${encodeURIComponent(requestId)}/alternative`,
      answer,
    ),
  );
}
