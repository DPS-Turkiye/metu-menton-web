import { AppointmentStatus, type Appointment } from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { POLL_INTERVAL, polling } from "@/lib/poll";
import { httpUrlOrNull } from "@/lib/utils";

/** From this many minutes before the start until the end, joining is the session's main action. */
export const JOIN_HIGHLIGHT_MINUTES = 15;

export type AppointmentJoin = {
  href: string;
  /** The session starts within `JOIN_HIGHLIGHT_MINUTES` or is under way: the join button is the highlighted one. */
  live: boolean;
};

/**
 * The join button of a confirmed session that has a link and is not over yet; null for anything else. It shows as
 * soon as the link is there and stands out from shortly before the start until the end.
 */
export function appointmentJoin(
  appointment: Pick<
    Appointment,
    "status" | "format" | "onlineUrl" | "startsAt" | "endsAt"
  >,
  now: Date,
): AppointmentJoin | null {
  const href = httpUrlOrNull(appointment.onlineUrl);
  if (
    !href ||
    appointment.status !== AppointmentStatus.Confirmed ||
    appointment.format === PeerMeetingFormat.InPerson ||
    Date.parse(appointment.endsAt) <= now.getTime()
  ) {
    return null;
  }
  const highlightFrom =
    Date.parse(appointment.startsAt) - JOIN_HIGHLIGHT_MINUTES * 60_000;
  return { href, live: now.getTime() >= highlightFrom };
}

/** A confirmed online session, not over yet, whose Meet link has not come: its join button is still to appear. */
export function awaitsMeetLink(
  appointment: Pick<Appointment, "status" | "format" | "onlineUrl" | "endsAt">,
  now: Date,
) {
  return (
    appointment.status === AppointmentStatus.Confirmed &&
    appointment.format === PeerMeetingFormat.Online &&
    httpUrlOrNull(appointment.onlineUrl) === null &&
    Date.parse(appointment.endsAt) > now.getTime()
  );
}

/** Polling for a missing link starts this long before the session: a link for one further off can wait. */
export const MEET_LINK_POLL_AHEAD_MS = 24 * 60 * 60_000;

/**
 * Polling for a screen that lists appointments: it asks again every `POLL_INTERVAL.meetLink` only while a session
 * within `MEET_LINK_POLL_AHEAD_MS` of its start is waiting on its Meet link (the peer mentor adds it, or the app
 * makes one), so the join button shows up without a reload, and stops once every link is in.
 */
export function meetLinkPolling<T>(
  appointmentsOf: (data: T) => readonly Appointment[],
) {
  const { refetchInterval: interval, meta } = polling(POLL_INTERVAL.meetLink);
  return {
    refetchInterval: (query: { state: { data: T | undefined } }) => {
      const data = query.state.data;
      const now = new Date();
      return data !== undefined &&
        appointmentsOf(data).some(
          (item) =>
            awaitsMeetLink(item, now) &&
            Date.parse(item.startsAt) - MEET_LINK_POLL_AHEAD_MS <=
              now.getTime(),
        )
        ? interval()
        : false;
    },
    meta,
  };
}
