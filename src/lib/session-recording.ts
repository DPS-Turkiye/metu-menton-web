import { z } from "zod";

import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
  type Appointment,
  type AppointmentRecording,
} from "@/interfaces/appointment";
import type { MeetingAssistantShare } from "@/interfaces/meeting-note";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import type { ReceivedMeetingReport, TranscriptLine } from "@/types/assistant";

const MEET_LINK =
  /^(?:(?:https:\/\/)?meet\.google\.com\/)?[a-z]{3}-[a-z]{4}-[a-z]{3}\/?(?:[?#].*)?$/i;

/** A Google Meet link or bare code, the only kind the recording bot can join; the backend checks it too. */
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
    Date.parse(appointment.startsAt) > now.getTime() &&
    // The bot stays in the room it joined, so the link waits until it is stopped; the recording card says why.
    !appointment.recording?.stoppable
  );
}

/** The recording card's line once consent can't change any more, as a key of `iaStudent.appointments.recording`. */
export function recordingStatusKey(recording: AppointmentRecording) {
  if (recording.deleted) return "deleted";
  if (recording.expired) return "expired";
  // Said before "stopped": what was heard until a stop is lost too when the transcript never comes.
  if (recording.transcriptFailed) return "transcriptFailed";
  if (recording.transcriptRetrying) return "transcriptRetrying";
  if (recording.stopped) return "stopped";
  if (recording.missed) return "missed";
  return recording.mine && recording.theirs ? "recorded" : "notRecorded";
}

/** Whether a transcript or report of the session is stored for its two people to read. */
export function hasSessionRecording(appointment: Appointment) {
  const recording = appointment.recording;
  if (!recording) return false;
  return recording.transcriptReady || recording.reportReady;
}

const text = z.string().catch("");
const optionalText = z.string().nullable().catch(null);
const textList = z
  .array(z.unknown())
  .transform((items) =>
    items.filter(
      (item): item is string =>
        typeof item === "string" && item.trim().length > 0,
    ),
  )
  .nullable()
  .catch(null);

const transcriptSchema = z
  .array(
    z
      .object({ id: text, speaker: text, text, at: text })
      .nullable()
      .catch(null),
  )
  .catch([])
  .transform((lines) => {
    const seen = new Set<string>();
    return lines.flatMap((line, position): TranscriptLine[] => {
      if (!line?.text.trim()) return [];
      // Each line is a list key, so a missing or repeated id gets one of its own.
      let id = line.id;
      for (let extra = 0; !id || seen.has(id); extra += 1) {
        id = `line-${String(position)}${extra ? `-${String(extra)}` : ""}`;
      }
      seen.add(id);
      return [{ ...line, id }];
    });
  });

const reportSchema = z
  .object({
    title: text,
    meetingDate: optionalText,
    topic: optionalText,
    summary: text,
    topicsDiscussed: textList,
    decisions: textList,
    actionItems: z
      .array(
        z
          .object({ task: text, owner: optionalText, due: optionalText })
          .nullable()
          .catch(null),
      )
      .transform((items) =>
        items.flatMap((item) => (item?.task.trim() ? [item] : [])),
      )
      .nullable()
      .catch(null),
    risksOrBlockers: textList,
    nextSteps: textList,
    model: text,
  })
  .nullable()
  .catch(null);

/**
 * The stored transcript and report as the screen can show them. They come from storage or an AI provider, so a
 * missing or mistyped field becomes empty instead of breaking the page.
 */
export function parseSessionRecording(
  share: Omit<MeetingAssistantShare, "transcript" | "report"> & {
    transcript: unknown;
    report: unknown;
  },
): Omit<MeetingAssistantShare, "transcript" | "report"> & {
  transcript: TranscriptLine[] | null;
  report: ReceivedMeetingReport | null;
} {
  return {
    ...share,
    transcript:
      share.transcript == null
        ? null
        : transcriptSchema.parse(share.transcript),
    report: share.report == null ? null : reportSchema.parse(share.report),
  };
}
