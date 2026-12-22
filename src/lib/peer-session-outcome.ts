import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
  type Appointment,
  type AppointmentOutcome,
} from "@/interfaces/appointment";
import type { PeerMeetingReport } from "@/interfaces/peer-reports";
import type { MeetingFeedbackPayload } from "@/lib/client/meetings";
import { PeerSessionOutcome } from "@/types/peer-session-outcome";

type OutcomeAppointment = Pick<
  Appointment,
  "kind" | "side" | "status" | "startsAt" | "outcome"
>;

/** The `iaIskur.session.rating.benefits` key of each benefit, in the order the form shows them. */
export const PEER_SESSION_BENEFIT_IDS = [
  "clarity",
  "resources",
  "perspective",
  "motivation",
] as const;

export type PeerSessionBenefitId = (typeof PEER_SESSION_BENEFIT_IDS)[number];

/**
 * The Turkish text saved for each benefit. Staff read the rows in the program's reports without a translation, the
 * same way the Teknokent benefits are saved.
 */
const PEER_SESSION_BENEFIT_TEXT: Record<PeerSessionBenefitId, string> = {
  clarity: "Ne yapacağım netleşti",
  resources: "Kaynak ya da bağlantı önerisi aldım",
  perspective: "Yeni bir bakış açısı kazandım",
  motivation: "Motivasyonum arttı",
};

export const PEER_SESSION_STARS = [1, 2, 3, 4, 5] as const;

/** A booked peer session that has started and was not called off: the only kind anyone can say how it went. */
function isPastPeerSession(appointment: OutcomeAppointment, now: Date) {
  return (
    appointment.kind === AppointmentKind.PeerMentoring &&
    appointment.status !== AppointmentStatus.Cancelled &&
    Date.parse(appointment.startsAt) <= now.getTime()
  );
}

export function peerSessionOutcome(
  outcome: Pick<AppointmentOutcome, "heldAt" | "noShowAt">,
): PeerSessionOutcome {
  if (outcome.heldAt) return PeerSessionOutcome.Held;
  if (outcome.noShowAt) return PeerSessionOutcome.NoShow;
  return PeerSessionOutcome.Unmarked;
}

/**
 * The outcome the mentor may mark, or null when there is nothing to mark. The backend makes the same checks: only
 * the session's mentor, only after it started, never on a cancelled one.
 */
export function markablePeerSessionOutcome(
  appointment: OutcomeAppointment,
  now: Date,
): PeerSessionOutcome | null {
  if (!appointment.outcome) return null;
  if (appointment.side !== AppointmentSide.Mentor) return null;
  if (!isPastPeerSession(appointment, now)) return null;
  return peerSessionOutcome(appointment.outcome);
}

/**
 * Whether the mentor may take back what they marked. The backend refuses it once the session's report is sent: the
 * report counted the session as held, and the mark stays as long as the report does.
 */
export function isPeerSessionOutcomeUndoable(
  outcome: Pick<AppointmentOutcome, "reportSent"> | null | undefined,
) {
  return !outcome?.reportSent;
}

/**
 * What the mentor marked on the meeting of a Görüşme raporu. The report exists only for the mentor's own meeting that
 * started and was not cancelled, so the page may always show the buttons.
 */
export function meetingReportOutcome(
  report: Pick<PeerMeetingReport, "heldConfirmedAt" | "noShowAt">,
): PeerSessionOutcome {
  return peerSessionOutcome({
    heldAt: report.heldConfirmedAt ?? null,
    noShowAt: report.noShowAt ?? null,
  });
}

/** Whether the mentee rated this session; it then shows "Değerlendirildi" instead of the form. */
export function isRatedPeerSession(appointment: OutcomeAppointment) {
  return (
    appointment.side === AppointmentSide.Mentee &&
    appointment.outcome?.rated === true
  );
}

/**
 * Whether the mentee may rate this session now: it started, was not cancelled, and they have not rated it. A session
 * the mentor marked as a no-show has nothing to rate. The mentor's "Görüşme yapıldı" is not waited for, because a
 * mentor may never press it.
 */
export function canRatePeerSession(appointment: OutcomeAppointment, now: Date) {
  const { outcome } = appointment;
  if (!outcome || outcome.rated || outcome.noShowAt) return false;
  return (
    appointment.side === AppointmentSide.Mentee &&
    isPastPeerSession(appointment, now)
  );
}

/** Whether the mentor marked the mentee's session as a no-show; the mentee is told instead of offered a rating. */
export function isNoShowForMentee(appointment: OutcomeAppointment) {
  return (
    appointment.side === AppointmentSide.Mentee &&
    appointment.kind === AppointmentKind.PeerMentoring &&
    Boolean(appointment.outcome?.noShowAt)
  );
}

/** The payload for `/feedback`: one rating of 1–5 and the picked benefits, in the form's order. */
export function peerSessionFeedback(
  stars: number,
  benefits: ReadonlySet<PeerSessionBenefitId>,
): MeetingFeedbackPayload {
  return {
    ratings: [stars],
    benefits: PEER_SESSION_BENEFIT_IDS.filter((id) => benefits.has(id)).map(
      (id) => PEER_SESSION_BENEFIT_TEXT[id],
    ),
  };
}
