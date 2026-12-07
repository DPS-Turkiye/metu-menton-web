"use client";

import { useTranslations } from "next-intl";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonVariant } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import type { PeerCancelForm } from "@/hooks/use-peer-cancellation";

/**
 * The confirmation for ending a peer mentoring or cancelling one session: what happens, an optional reason the other
 * student reads in their notice, and the confirm button.
 */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function PeerCancelDialog({
  id,
  title,
  body,
  confirmLabel,
  confirmingLabel,
  form,
}: {
  /** Unique on the page; the title and the reason field are named after it. */
  id: string;
  title: string;
  body: string;
  confirmLabel: string;
  /** Shown on the confirm button while the cancel is on its way. */
  confirmingLabel: string;
  form: PeerCancelForm;
}) {
  const t = useTranslations("iaIskur.cancel");
  const titleId = `${id}-title`;
  const reasonId = `${id}-reason`;
  return (
    <ModalDialog
      labelledBy={titleId}
      onClose={form.dismiss}
      panelClassName="w-full max-w-[520px] rounded-[28px] bg-background-surface p-7 shadow-modal outline-none"
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void form.confirm();
        }}
      >
        <div className="space-y-2">
          <h2 id={titleId} className="type-h3 text-text-primary">
            {title}
          </h2>
          <p className="type-body-sm text-text-secondary">{body}</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={reasonId} className="type-label text-text-primary">
            {t("reasonLabel")}
          </label>
          <textarea
            id={reasonId}
            value={form.reason}
            maxLength={form.reasonMax}
            rows={3}
            placeholder={t("reasonPlaceholder")}
            onChange={(event) => form.setReason(event.target.value)}
            className="w-full rounded-input border border-border-control bg-background-surface px-4 py-3 type-body text-text-primary placeholder:text-text-placeholder focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-border-selected"
          />
        </div>
        {form.error ? (
          <InlineAlert tone={StatusTone.Error} title={form.error} />
        ) : null}
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant={ButtonVariant.Secondary}
            onClick={form.dismiss}
            disabled={form.isCancelling}
          >
            {t("keep")}
          </Button>
          <Button type="submit" disabled={form.isCancelling}>
            {form.isCancelling ? confirmingLabel : confirmLabel}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
