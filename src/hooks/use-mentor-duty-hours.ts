"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { useInstitutionRecord } from "@/hooks/use-institution-record";
import { iskurOnboardingQueryKey } from "@/hooks/use-iskur-onboarding";
import { useStudentAppointmentsQuery } from "@/hooks/use-student-appointments";
import { getIskurOnboarding } from "@/lib/client/iskur-onboarding";
import { getIskurWeek } from "@/lib/client/iskur-weeks";
import { iskurWeekQueryKey } from "@/lib/iskur-weeks";
import {
  busyRanges,
  dutyDays,
  suggestedOffers,
  type DutyRange,
} from "@/lib/mentor-duty-hours";

const NO_DUTY: DutyRange[] = [];
const NO_SUGGESTION: ReturnType<typeof suggestedOffers> = [];

/**
 * An İŞKUR intern's work hours and recommended weekly mentoring time (Figma 6.8). They guide the mentoring hours but
 * never limit them: a peer mentor may offer any day and time. Empty for a mentor who is not an intern, or one whose
 * work hours are not known yet.
 */
export function useMentorDutyHours() {
  const institution = useInstitutionRecord();
  const intern = institution.data?.iskurParticipant ?? false;
  const onboarding = useQuery({
    queryKey: iskurOnboardingQueryKey,
    queryFn: getIskurOnboarding,
    enabled: intern,
    retry: false,
  });
  const form = onboarding.data?.form;
  const duty = form?.submittedAt ? form.schedule : NO_DUTY;
  // A form cached from another account in this tab must not stand for a non-intern's days.
  const known = intern && onboarding.isSuccess;
  const days = useMemo(() => (known ? dutyDays(duty) : null), [known, duty]);
  const week = useQuery({
    queryKey: iskurWeekQueryKey(null),
    queryFn: () => getIskurWeek(null),
    enabled: duty.length > 0,
    retry: false,
  });
  const mentoringMinutes = week.data?.split?.mentoringMinutes ?? null;
  // Meetings on either side keep their hours out of a suggestion; until they are known, nothing is suggested.
  const appointments = useStudentAppointmentsQuery();
  const [now] = useState(() => new Date());
  const suggestion = useMemo(
    () =>
      appointments.data
        ? suggestedOffers(
            duty,
            mentoringMinutes,
            busyRanges(appointments.data, now),
          )
        : NO_SUGGESTION,
    [duty, mentoringMinutes, appointments.data, now],
  );
  return {
    // The week and the meetings are waited for too, so a suggestion built from them does not replace hours shown.
    isLoading:
      institution.isLoading ||
      onboarding.isLoading ||
      week.isLoading ||
      (duty.length > 0 && appointments.isLoading),
    duty,
    /**
     * The days of the week the intern works, from their sent İŞKUR form; empty until it is sent. Null when not known:
     * for someone who is not an intern, or when the form could not be read (never shown as "none saved").
     */
    days,
    /** The week's mentoring minutes; null while the intern's split is not known. */
    mentoringMinutes,
    /** Mentoring hours proposed from the free work hours, for someone who has saved none yet. */
    suggestion,
  };
}

export type MentorDutyHours = ReturnType<typeof useMentorDutyHours>;
