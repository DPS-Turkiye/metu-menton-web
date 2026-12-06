import { AppointmentStatus, type Appointment } from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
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
