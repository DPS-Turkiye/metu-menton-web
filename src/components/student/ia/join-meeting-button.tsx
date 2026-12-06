// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { Video } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  buttonClasses,
  ButtonSize,
  ButtonVariant,
} from "@/components/ia/button";
import { MeetingJoinLink } from "@/components/meeting-join-link";
import type { AppointmentJoin } from "@/lib/appointment-join";

/**
 * "Görüşmeye katıl" of a session with a link: an outline button until shortly before the start, then the
 * highlighted main action until the end. On a computer the meeting opens beside the page.
 */
export function JoinMeetingButton({
  join,
  name,
}: {
  join: AppointmentJoin;
  /** Who the session is with: every row has a join button, so each one says whose meeting it opens. */
  name: string;
}) {
  const t = useTranslations("iaStudent.appointments.join");
  return (
    <MeetingJoinLink
      href={join.href}
      ariaLabel={t("actionWith", { name })}
      className={buttonClasses(
        join.live ? ButtonVariant.Primary : ButtonVariant.Ghost,
        ButtonSize.Small,
      )}
    >
      <Video aria-hidden className="size-4" strokeWidth={1.5} />
      {t("action")}
    </MeetingJoinLink>
  );
}
