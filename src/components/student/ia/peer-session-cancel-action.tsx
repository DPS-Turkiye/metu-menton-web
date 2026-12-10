"use client";

import { useLocale, useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { PeerCancelDialog } from "@/components/student/peer-cancel-dialog";
import { NameSuffix } from "@/components/student/peer-mentor-directory";
import { usePeerSessionCancel } from "@/hooks/use-peer-cancellation";
import type { Appointment } from "@/interfaces/appointment";
import { formatTurkishTime } from "@/lib/turkey-time";
import { formatWeekdayDayMonth } from "@/lib/utils";

/** "Randevuyu iptal et" on a booked peer session, for the mentor and the mentee alike; the mentoring goes on. */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function PeerSessionCancelAction({
  appointment,
}: {
  appointment: Appointment;
}) {
  const t = useTranslations("iaIskur.cancel.session");
  const locale = useLocale();
  const cancel = usePeerSessionCancel();
  const name = appointment.counterpart.fullName;
  return (
    <>
      <Button
        variant={ButtonVariant.Ghost}
        size={ButtonSize.Small}
        onClick={() => cancel.ask(appointment)}
      >
        {t("button")}
        <NameSuffix name={name} />
      </Button>
      {cancel.target ? (
        <PeerCancelDialog
          id={`peer-session-cancel-${appointment.id}`}
          title={t("title")}
          body={t("body", {
            name,
            time: `${formatWeekdayDayMonth(appointment.startsAt, locale)} ${formatTurkishTime(appointment.startsAt, locale)}`,
          })}
          confirmLabel={t("confirm")}
          confirmingLabel={t("confirming")}
          form={cancel}
          session={{ categories: cancel.categories, late: cancel.late }}
        />
      ) : null}
    </>
  );
}
