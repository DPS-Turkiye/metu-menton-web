// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import type { IskurWorkspaceState } from "@/hooks/use-iskur-workspace";
import { errorMessage } from "@/lib/utils";
import type { IskurDialog, IskurDialogKind } from "@/types/iskur-workspace";

/** "Ekipleri duyur", before it goes: how many hear it, how, and whose message would name no leader. */
export function IskurAnnounceDialog({
  state,
  dialog,
}: {
  state: IskurWorkspaceState;
  dialog: Extract<IskurDialog, { kind: IskurDialogKind.Announce }>;
}) {
  const t = useTranslations("iskurWorkspace");
  const titleId = useId();
  const { audience } = dialog;
  return (
    <ModalDialog labelledBy={titleId} onClose={state.close}>
      <h2 id={titleId} className="type-h4 text-text-primary">
        {dialog.name
          ? t("announceTitle", { name: dialog.name })
          : t("announceAllTitle")}
      </h2>
      <p className="type-body-sm text-text-secondary">
        {dialog.mailOn
          ? t("announceBody", { count: audience.count })
          : t("announceBodyMailOff", { count: audience.count })}
      </p>
      {audience.changed > 0 ? (
        <p className="type-body-sm text-text-secondary">
          {t("announceChanged", { count: audience.changed })}
        </p>
      ) : null}
      {audience.withoutLeader.length > 0 ? (
        <div className="rounded-2xl bg-status-warning-bg p-3 type-body-sm text-status-warning-text">
          <p>
            {t("announceWithoutLeader", {
              count: audience.withoutLeader.length,
            })}
          </p>
          <p>{audience.withoutLeader.join(", ")}</p>
        </div>
      ) : null}
      {audience.count > 0 ? (
        <p className="type-body-sm text-text-secondary">
          {t("announceIrreversible")}
        </p>
      ) : null}
      {state.actionError ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {errorMessage(state.actionError, t("saveFailed"))}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          size={ButtonSize.Small}
          variant={ButtonVariant.Ghost}
          disabled={state.saving}
          onClick={state.close}
        >
          {t("cancel")}
        </Button>
        <Button
          size={ButtonSize.Small}
          disabled={state.saving || audience.count === 0}
          onClick={state.confirm}
        >
          {t("confirmAnnounce")}
        </Button>
      </div>
    </ModalDialog>
  );
}
