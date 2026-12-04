"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { NameSuffix } from "@/components/student/peer-mentor-directory";
import { PeerRequestWithdrawDialog } from "@/components/student/peer-request-withdraw-dialog";
import { usePeerRequestWithdrawal } from "@/hooks/use-peer-mentoring";
import type { Appointment } from "@/interfaces/appointment";
import { withdrawablePeerRequest } from "@/lib/peer-mentoring";

/** "Talebi geri çek" on a sent peer request in Randevularım's Talepler (Figma 3.6), and its confirmation. */
export function PeerRequestWithdrawAction({
  appointment,
}: {
  appointment: Appointment;
}) {
  const t = useTranslations("iaIskur.take.mine");
  const withdrawal = usePeerRequestWithdrawal();
  return (
    <>
      <Button
        variant={ButtonVariant.Ghost}
        size={ButtonSize.Small}
        onClick={() => withdrawal.ask(withdrawablePeerRequest(appointment))}
      >
        {t("withdraw")}
        <NameSuffix name={appointment.counterpart.fullName} />
      </Button>
      {withdrawal.pending ? (
        <PeerRequestWithdrawDialog
          request={withdrawal.pending}
          withdrawal={withdrawal}
        />
      ) : null}
    </>
  );
}
