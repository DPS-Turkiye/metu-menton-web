"use client";

import { useTranslations } from "next-intl";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonVariant } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import type { PeerCancelForm } from "@/hooks/use-peer-cancellation";
import type { SelectablePeerSessionCancelCategory } from "@/lib/peer-mentoring";

/**
 * The confirmation for ending a peer mentoring or cancelling one session: what happens, and the confirm button. Ending
 * a mentoring takes an optional reason the other student reads in their notice. Cancelling a session takes a required
 * reason category (the other student hears it) and an optional note only the program's staff read, and says first
 * when the cancel will be recorded as late.
 */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function PeerCancelDialog({
  id,
  title,
  body,
  confirmLabel,
  confirmingLabel,
  form,
  session,
}: {
  /** Unique on the page; the title and the reason field are named after it. */
  id: string;
  title: string;
  body: string;
  confirmLabel: string;
  /** Shown on the confirm button while the cancel is on its way. */
  confirmingLabel: string;
  form: PeerCancelForm;
  /** For a session cancel: the categories to pick from, and whether it would be a late cancel. */
  session?: {
    categories: readonly SelectablePeerSessionCancelCategory[];
    late: boolean;
  };
}) {
  const t = useTranslations("iaIskur.cancel");
  const titleId = `${id}-title`;
  const reasonId = `${id}-reason`;
  const noteHintId = `${id}-note-hint`;
  const lateId = `${id}-late`;
  const categoryErrorId = `${id}-category-error`;
  const legendId = `${id}-category-legend`;
  return (
    <ModalDialog
      labelledBy={titleId}
      describedBy={session?.late ? lateId : undefined}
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
        {session?.late ? (
          <div id={lateId}>
            <InlineAlert tone={StatusTone.Warning} title={t("late")} />
          </div>
        ) : null}
        {session ? (
          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={
              form.categoryMissing ? categoryErrorId : undefined
            }
          >
            <legend id={legendId} className="type-label text-text-primary">
              {t("category.legend")}
            </legend>
            <div
              role="radiogroup"
              aria-labelledby={legendId}
              aria-required="true"
              className="mt-2 flex flex-wrap gap-2"
            >
              {session.categories.map((category) => (
                <label
                  key={category}
                  className="flex cursor-pointer items-center gap-2 rounded-full border border-border-control px-3.5 py-2 type-body-sm text-text-primary has-[:checked]:border-border-selected has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-border-selected"
                >
                  <input
                    type="radio"
                    name={`${id}-category`}
                    value={category}
                    checked={form.category === category}
                    onChange={() => form.selectCategory(category)}
                    className="accent-current"
                  />
                  {t(`category.options.${category}`)}
                </label>
              ))}
            </div>
            {form.categoryMissing ? (
              <p
                id={categoryErrorId}
                role="alert"
                className="type-body-sm text-status-error-text"
              >
                {t("session.categoryRequired")}
              </p>
            ) : null}
          </fieldset>
        ) : null}
        <div className="flex flex-col gap-2">
          <label htmlFor={reasonId} className="type-label text-text-primary">
            {session ? t("noteLabel") : t("reasonLabel")}
          </label>
          <textarea
            id={reasonId}
            value={form.reason}
            maxLength={form.reasonMax}
            rows={3}
            placeholder={session ? undefined : t("reasonPlaceholder")}
            aria-describedby={session ? noteHintId : undefined}
            onChange={(event) => form.setReason(event.target.value)}
            className="w-full rounded-input border border-border-control bg-background-surface px-4 py-3 type-body text-text-primary placeholder:text-text-placeholder focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-border-selected"
          />
          {session ? (
            <p id={noteHintId} className="type-body-sm text-text-secondary">
              {t("noteHint")}
            </p>
          ) : null}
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
