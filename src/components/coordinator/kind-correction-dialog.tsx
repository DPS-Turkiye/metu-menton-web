// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { ProgramBlockers } from "@/components/common/program-blockers";
import { Button, ButtonVariant } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import type { useKindCorrection } from "@/hooks/use-kind-correction";

/** Confirms moving a student who answered the İŞKUR question wrong, and says what open work keeps them. */
export function KindCorrectionDialog({
  correction,
}: {
  correction: ReturnType<typeof useKindCorrection>;
}) {
  const t = useTranslations("kindCorrection");
  const titleId = useId();
  if (!correction.target || !correction.to) return null;
  return (
    <ModalDialog labelledBy={titleId} onClose={correction.close}>
      <h2 id={titleId} className="type-h4 text-text-primary">
        {t(`title.${correction.to}`, { name: correction.target.fullName })}
      </h2>
      <p className="type-body-sm text-text-secondary">{t("note")}</p>
      {correction.blockers.length > 0 ? (
        <ProgramBlockers title={t("blocked")} blockers={correction.blockers} />
      ) : null}
      {correction.error ? (
        <InlineAlert tone={StatusTone.Error}>{correction.error}</InlineAlert>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          variant={ButtonVariant.Ghost}
          onClick={correction.close}
          disabled={correction.saving}
        >
          {t("cancel")}
        </Button>
        <Button onClick={correction.confirm} disabled={correction.saving}>
          {t("confirm")}
        </Button>
      </div>
    </ModalDialog>
  );
}
