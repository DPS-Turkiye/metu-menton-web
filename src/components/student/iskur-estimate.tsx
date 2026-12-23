// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonSize } from "@/components/ia/button";
import { useReportDuration } from "@/hooks/use-report-format";
import { formatHours } from "@/lib/iskur-onboarding";
import {
  estimateFromHours,
  isEstimateOverLimit,
  ISKUR_TASK_MAX_MINUTES,
} from "@/lib/iskur-tasks";

/** A task's estimate typed in hours, between the − and + buttons. Text that is not hours keeps the value before it. */
export function IskurEstimateInput({
  minutes,
  emptyText = "",
  onChange,
  onClear,
}: {
  minutes: number | null;
  /** Shown while there is no estimate. */
  emptyText?: string;
  onChange: (minutes: number) => void;
  /** Given where a task may go without an estimate: emptying the field then removes it. */
  onClear?: () => void;
}) {
  const t = useTranslations("iskurEstimate");
  const locale = useLocale();
  const duration = useReportDuration();
  const [typed, setTyped] = useState<{
    text: string;
    before: number | null;
  } | null>(null);

  const type = (text: string) => {
    const before = typed ? typed.before : minutes;
    setTyped({ text, before });
    const empty = text.trim() === "" && onClear !== undefined;
    const next = estimateFromHours(text) ?? (empty ? null : before);
    if (next == null) onClear?.();
    else onChange(next);
  };

  return (
    <span className="flex h-12 items-center gap-1 rounded-input border border-border-control bg-background-surface px-3 type-body text-text-primary focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-border-selected">
      <input
        inputMode="decimal"
        aria-label={t("hours")}
        aria-invalid={isEstimateOverLimit(minutes)}
        value={
          typed?.text ?? (minutes == null ? "" : formatHours(minutes, locale))
        }
        placeholder={emptyText}
        onChange={(event) => type(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !typed) return;
          // Enter sends the form: never with a value the field does not show, so the first one only puts it back.
          if (minutes != null && estimateFromHours(typed.text) == null) {
            event.preventDefault();
          }
          setTyped(null);
        }}
        onBlur={() => setTyped(null)}
        className="w-[5ch] bg-transparent text-right outline-none placeholder:text-text-placeholder"
      />
      <span aria-hidden>{t("unit")}</span>
      <output aria-live="polite" className="sr-only">
        {minutes == null ? emptyText : duration(minutes)}
      </output>
    </span>
  );
}

/** Why a task longer than the limit was not sent. The form behind it keeps what was written. */
export function IskurEstimateLimitDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("iskurEstimate");
  const locale = useLocale();
  const id = useId();
  const max = formatHours(ISKUR_TASK_MAX_MINUTES, locale);
  return (
    <ModalDialog
      labelledBy={`${id}-title`}
      describedBy={`${id}-body`}
      onClose={onClose}
    >
      <h2 id={`${id}-title`} className="type-h4 text-text-primary">
        {t("limitTitle", { max })}
      </h2>
      <p id={`${id}-body`} className="type-body-sm text-text-secondary">
        {t("limitBody")}
      </p>
      <div className="flex justify-end">
        <Button size={ButtonSize.Small} onClick={onClose}>
          {t("limitClose")}
        </Button>
      </div>
    </ModalDialog>
  );
}
