"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { useInstitutionRecord } from "@/hooks/use-institution-record";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { useOfficeHoursOpen } from "@/hooks/use-office-hours-open";
import {
  PEER_MENTORS_QUERY_KEY,
  usePeerMentoringRequests,
} from "@/hooks/use-peer-mentoring";
import { AppointmentSide } from "@/interfaces/appointment";
import type { StudentHome } from "@/interfaces/student-home";
import { rangeMinutes } from "@/lib/academician-office-hours";
import {
  appointmentJoin,
  awaitsMeetLink,
  meetLinkPolling,
} from "@/lib/appointment-join";
import { currentTime } from "@/lib/appointments";
import { getPeerMentors } from "@/lib/client/peer-mentoring";
import { getStudentHome } from "@/lib/client/student-home";
import { isPeerRequestAppointment } from "@/lib/peer-mentoring";
import { canSetSessionLink } from "@/lib/session-recording";
import {
  greetingName,
  nearDay,
  openPeerRequests,
  recommendedPeerMentors,
  summarizeAppointments,
  waitingPreview,
} from "@/lib/student-home";
import { toTurkishWallClock } from "@/lib/turkey-time";
import { dayPart } from "@/lib/utils";

export const STUDENT_HOME_QUERY_KEY = ["student-home"] as const;
export const STUDENT_PROFILE_COMPLETION_HREF = "/student/profile/complete";
const STUDENT_PROFILE_HREF = "/student/profile";
const NO_FILTER = { category: null, query: "" } as const;

/** Ana Sayfa: the next session, what waits on an answer, the advisor and two peer mentors to ask. */
export function useStudentHome() {
  const tCommon = useTranslations("common");
  const officeHours = useOfficeHoursOpen();
  const home = useQuery({
    queryKey: [...STUDENT_HOME_QUERY_KEY, officeHours.open],
    queryFn: () => getStudentHome(officeHours.open),
    enabled: officeHours.settled,
    ...meetLinkPolling((data: StudentHome) => data.appointments),
  });
  const record = useInstitutionRecord();
  const requests = usePeerMentoringRequests();
  // The directory's unfiltered list, so both screens share one cache entry.
  const mentors = useQuery({
    queryKey: [...PEER_MENTORS_QUERY_KEY, NO_FILTER.category, NO_FILTER.query],
    queryFn: () => getPeerMentors(NO_FILTER),
  });

  // The join button and the link field go by the minute clock, so they change at the start without a refetch.
  const clock = useMinuteClock();

  // As of the last load, so a render stays pure; each refetch moves it forward.
  const now = new Date(home.dataUpdatedAt);
  // A sent peer request is listed with the peer requests below, not a second time as an appointment.
  const appointments = summarizeAppointments(
    (home.data?.appointments ?? []).filter(
      (item) => !isPeerRequestAppointment(item),
    ),
    now,
  );
  const waiting = waitingPreview(
    appointments.awaiting,
    openPeerRequests(requests.data ?? []),
  );

  return {
    isLoading: home.isLoading,
    error: home.error,
    ready: home.data !== undefined,
    // Only once the data is in, so the server-rendered page never carries a greeting for the server's clock.
    greeting: home.data ? tCommon(`greeting.${dayPart()}`) : null,
    name: greetingName(record.data?.fullName),
    advisor: record.data?.advisor ?? null,
    profileHref: home.data?.profileCompleted
      ? STUDENT_PROFILE_HREF
      : STUDENT_PROFILE_COMPLETION_HREF,
    next: appointments.next,
    /** The next session's length in minutes, at the time it stands at now. */
    nextMinutes: appointments.next
      ? rangeMinutes(currentTime(appointments.next))
      : null,
    nextJoin: appointments.next
      ? appointmentJoin(appointments.next, clock)
      : null,
    /** The mentee's online session whose link is still to come: the card says the join button follows. */
    nextAwaitsLink: appointments.next
      ? appointments.next.side !== AppointmentSide.Mentor &&
        awaitsMeetLink(appointments.next, clock)
      : false,
    /** The peer mentor of an online session ahead types its Meet link right on the card. */
    nextCanSetLink: appointments.next
      ? canSetSessionLink(appointments.next, clock)
      : false,
    nextDay: appointments.next
      ? nearDay(currentTime(appointments.next).startsAt, now)
      : null,
    reply: appointments.reply,
    // The header names Turkey's day, like the "BUGÜN" beside the next session.
    today: home.data ? toTurkishWallClock(now) : null,
    confirmedCount: appointments.confirmedCount,
    awaiting: waiting.awaiting,
    peerRequests: waiting.peerRequests,
    requestCount: waiting.total,
    mentors: recommendedPeerMentors(mentors.data ?? []),
  };
}

export type StudentHomeModel = ReturnType<typeof useStudentHome>;
