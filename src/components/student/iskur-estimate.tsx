// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonSize } from "@/components/ia/button";
import { useReportDuration } from "@/hooks/use-report-format";
import { formatHours } from "@/lib/iskur-onboarding";
import { isEstimateOverLimit, ISKUR_TASK_MAX_MINUTES } from "@/lib/iskur-tasks";

/** A task's estimate typed in hours, between the − and + buttons. */
export function IskurEstimateInput({
  minutes,
  text,
  unread,
  problemId,
  emptyText = "",
  onType,
  onLeave,
}: {
  minutes: number | null;
  /** The hours as they are being typed; null shows the minutes. */
  text: string | null;
  /** The text cannot be read as hours; {@link IskurEstimateProblem} under {@link problemId} says so. */
  unread: boolean;
  problemId: string;
  /** Shown while there is no estimate. */
  emptyText?: string;
  onType: (text: string) => void;
  onLeave: () => void;
}) {
  const t = useTranslations("iskurEstimate");
  const locale = useLocale();
  const duration = useReportDuration();
  return (
    <span
      className={`flex h-12 items-center gap-1 rounded-input border bg-background-surface px-3 type-body text-text-primary focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-border-selected ${unread ? "border-status-error-border" : "border-border-control"}`}
    >
      <input
        inputMode="decimal"
        aria-label={t("hours")}
        aria-invalid={unread || isEstimateOverLimit(minutes)}
        aria-describedby={unread ? problemId : undefined}
        value={text ?? (minutes == null ? "" : formatHours(minutes, locale))}
        placeholder={emptyText}
        onChange={(event) => onType(event.target.value)}
        onBlur={onLeave}
        className="w-[5ch] bg-transparent text-right outline-none placeholder:text-text-placeholder"
      />
      <span aria-hidden>{t("unit")}</span>
      <output aria-live="polite" className="sr-only">
        {minutes == null ? emptyText : duration(minutes)}
      </output>
    </span>
  );
}

/** What to type instead, while the hours cannot be read and the form waits. */
export function IskurEstimateProblem({ id }: { id: string }) {
  const t = useTranslations("iskurEstimate");
  return (
    <p id={id} className="type-caption text-status-error-text">
      {t("unread")}
    </p>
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
