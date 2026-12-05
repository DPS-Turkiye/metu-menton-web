import type {
  Appointment,
  AppointmentRecording,
} from "@/interfaces/appointment";
import type { MeetingAssistantShare } from "@/interfaces/meeting-note";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { resolveAssistantShare } from "@/lib/client/meeting-notes";
import { getStudentOfficeHoursAppointments } from "@/lib/client/student-office-hours";
import { parseSessionRecording } from "@/lib/session-recording";

/**
 * The peer-mentoring sessions booked on the student's requests, as mentee and as mentor, plus the Office Hours
 * requests when Office Hours is open to the student (while it is coming soon the backend refuses them).
 */
export async function getStudentAppointments(
  officeHoursOpen: boolean,
): Promise<Appointment[]> {
  const [peer, officeHours] = await Promise.all([
    backendHttp.get<Appointment[]>("/api/peer-mentoring/appointments"),
    officeHoursOpen ? getStudentOfficeHoursAppointments() : [],
  ]);
  return [...requireSuccess(peer), ...officeHours];
}

/** Gives (true) or takes back (false) the caller's consent to record one of their peer sessions. */
export async function setSessionRecordingConsent(
  meetingId: string,
  consent: boolean,
): Promise<AppointmentRecording> {
  return requireSuccess(
    await backendHttp.put<AppointmentRecording>(
      `/api/peer-mentoring/appointments/${encodeURIComponent(meetingId)}/recording-consent`,
      { consent },
    ),
  );
}

/** A recorded peer session's transcript and AI meeting report; only its two people may read them. */
export async function getSessionRecording(meetingId: string) {
  return parseSessionRecording(
    await resolveAssistantShare(
      requireSuccess(
        await backendHttp.get<MeetingAssistantShare>(
          `/api/peer-mentoring/appointments/${encodeURIComponent(meetingId)}/recording`,
        ),
      ),
    ),
  );
}
