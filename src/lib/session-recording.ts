import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
  type Appointment,
} from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";

const MEET_LINK =
  /^(?:https:\/\/)?meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}(?:[/?#].*)?$/i;

/** A Google Meet link, the only kind the recording bot can join; the backend checks it too. */
export function isGoogleMeetLink(value: string) {
  return MEET_LINK.test(value.trim());
}

/** Where a recorded peer session's transcript and AI report are read. */
export function sessionRecordingHref(meetingId: string) {
  return `/student/appointments/${encodeURIComponent(meetingId)}/recording`;
}

/** The peer mentor sets the link of an online session that is still ahead. */
export function canSetSessionLink(appointment: Appointment, now: Date) {
  return (
    appointment.kind === AppointmentKind.PeerMentoring &&
    appointment.side === AppointmentSide.Mentor &&
    appointment.format === PeerMeetingFormat.Online &&
    appointment.status === AppointmentStatus.Confirmed &&
    Date.parse(appointment.startsAt) > now.getTime()
  );
}

/** Whether a transcript or report of the session is stored for its two people to read. */
export function hasSessionRecording(appointment: Appointment) {
  const recording = appointment.recording;
  if (!recording) return false;
  return recording.transcriptReady || recording.reportReady;
}
