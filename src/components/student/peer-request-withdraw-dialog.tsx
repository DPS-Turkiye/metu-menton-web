"use client";

import { useTranslations } from "next-intl";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonVariant } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import type { usePeerRequestWithdrawal } from "@/hooks/use-peer-mentoring";
import type { WithdrawablePeerRequest } from "@/interfaces/peer-mentoring";

/** "Talebi geri çekmek istiyor musun?" for a sent peer request, from Mentorluklarım or Randevularım. */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function PeerRequestWithdrawDialog({
  request,
  withdrawal,
}: {
  request: WithdrawablePeerRequest;
  withdrawal: ReturnType<typeof usePeerRequestWithdrawal>;
}) {
  const t = useTranslations("iaIskur.take.withdraw");
  return (
    <ModalDialog
      labelledBy="peer-withdraw-title"
      onClose={withdrawal.dismiss}
      panelClassName="w-full max-w-[480px] rounded-[28px] bg-background-surface p-7 shadow-modal outline-none"
    >
      <div className="flex flex-col gap-5">
        <div className="space-y-2">
          <h2 id="peer-withdraw-title" className="type-h3 text-text-primary">
            {t("title")}
          </h2>
          <p className="type-body-sm text-text-secondary">
            {t("body", { name: request.mentor.fullName })}
          </p>
        </div>
        {withdrawal.error ? (
          <InlineAlert tone={StatusTone.Error} title={withdrawal.error} />
        ) : null}
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant={ButtonVariant.Secondary}
            onClick={withdrawal.dismiss}
            disabled={withdrawal.isWithdrawing}
          >
            {t("keep")}
          </Button>
          <Button
            onClick={() => void withdrawal.confirm()}
            disabled={withdrawal.isWithdrawing}
          >
            {withdrawal.isWithdrawing ? t("confirming") : t("confirm")}
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
