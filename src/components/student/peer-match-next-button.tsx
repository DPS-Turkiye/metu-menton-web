"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button, ButtonSize } from "@/components/ia/button";
import { NameSuffix } from "@/components/student/peer-mentor-directory";
import { PeerMatchNextStep } from "@/types/iskur-student";

const APPOINTMENTS_HREF = "/student/appointments";

/**
 * What an accepted peer match offers next: its upcoming session or pending time on Randevularım, or booking the next
 * session. Nothing while the sessions load.
 */
export function PeerMatchNextButton({
  step,
  onBook,
  children,
  mentorName,
  fullWidth = false,
}: {
  step: PeerMatchNextStep;
  onBook: () => void;
  /** The booking button's text. */
  children: ReactNode;
  /** Said after each control's text, for screen readers, where several mentors' controls could be confused. */
  mentorName?: string | undefined;
  fullWidth?: boolean;
}) {
  const t = useTranslations("iaIskur.take.mine");
  const size = fullWidth ? ButtonSize.Large : ButtonSize.Medium;
  switch (step) {
    case PeerMatchNextStep.SeeAppointment:
      return (
        <Button href={APPOINTMENTS_HREF} size={size} fullWidth={fullWidth}>
          {t("seeAppointment")}
          {mentorName ? <NameSuffix name={mentorName} /> : null}
        </Button>
      );
    case PeerMatchNextStep.SeeProposal:
      return (
        <Button href={APPOINTMENTS_HREF} size={size} fullWidth={fullWidth}>
          {t("seeProposal")}
          {mentorName ? <NameSuffix name={mentorName} /> : null}
        </Button>
      );
    case PeerMatchNextStep.Waiting:
      return null;
    case PeerMatchNextStep.Book:
      return (
        <Button onClick={onBook} size={size} fullWidth={fullWidth}>
          <CalendarDays aria-hidden className="size-5" strokeWidth={1.5} />
          {children}
          {mentorName ? <NameSuffix name={mentorName} /> : null}
        </Button>
      );
  }
}
