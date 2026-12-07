// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { InlineAlert } from "@/components/ia/inline-alert";
import { PageHeader } from "@/components/ia/page-header";
import { StatusTone } from "@/components/ia/status-badge";
import { DayTable } from "@/components/iskur/day-table";
import { useIskurHours } from "@/hooks/use-iskur-hours";
import { formatHours, ISKUR_ONBOARDING_HREF } from "@/lib/iskur-onboarding";
import { errorMessage } from "@/lib/utils";

type Hours = ReturnType<typeof useIskurHours>;

/**
 * "Görev saatlerim": a placed intern spreads their weekly hours over other days or times when their İŞKUR hours
 * change, and asks the coordinators for another number of days.
 */
export function IskurHoursView() {
  const t = useTranslations("iskurHours");
  const hours = useIskurHours();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")}>
        <p className="type-body text-text-secondary">{t("intro")}</p>
      </PageHeader>
      <Body hours={hours} />
    </div>
  );
}

function Body({ hours }: { hours: Hours }) {
  const t = useTranslations("iskurHours");
  if (hours.isLoading) {
    return (
      <p role="status" className="type-body text-text-secondary">
        {t("loading")}
      </p>
    );
  }
  if (hours.loadError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="type-body text-status-error-text">
          {errorMessage(hours.loadError, t("loadFailed"))}
        </p>
        <Button variant={ButtonVariant.Ghost} onClick={hours.retry}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  if (!hours.placed) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <p className="type-body text-text-secondary">
          {t(hours.placedDays === null ? "notPlaced" : "formFirst")}
        </p>
        <Button
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Small}
          href={ISKUR_ONBOARDING_HREF}
        >
          {t("openForm")}
        </Button>
      </Card>
    );
  }
  return (
    <>
      <ScheduleCard hours={hours} />
      <DayCountCard hours={hours} />
    </>
  );
}

function ScheduleCard({ hours }: { hours: Hours }) {
  const t = useTranslations("iskurHours");
  const tDays = useTranslations("iskurOnboarding.days");
  const locale = useLocale();
  const format = (minutes: number) => formatHours(minutes, locale);
  return (
    <Card labelledBy="iskur-hours-schedule" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2
          id="iskur-hours-schedule"
          className="flex-1 type-title-card text-text-primary"
        >
          {t("scheduleTitle")}
        </h2>
        <span className="inline-flex h-8 items-center rounded-full bg-background-subtle px-3 type-label-sm text-text-secondary">
          {tDays("calendarDays", { count: hours.scheduledDays.length })}
        </span>
      </div>
      <p className="type-body-sm text-text-secondary">
        {t("scheduleIntro", {
          days: hours.placedDays ?? 0,
          hours: format(hours.targetMinutes),
        })}
      </p>
      <DayTable model={hours} />
      {hours.overlaps ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {tDays("overlap")}
        </p>
      ) : null}
      <p
        role="status"
        className={`type-label ${hours.matches ? "text-status-success-text" : "text-status-warning-text"}`}
      >
        {t(hours.matches ? "totalOk" : "totalOff", {
          done: format(hours.totalMinutes),
          target: format(hours.targetMinutes),
        })}
      </p>
      <InlineAlert tone={StatusTone.Info}>{t("notice")}</InlineAlert>
      <div className="flex flex-wrap justify-end gap-3">
        {hours.changed ? (
          <Button
            variant={ButtonVariant.Tertiary}
            disabled={hours.saving}
            onClick={hours.reset}
          >
            {t("reset")}
          </Button>
        ) : null}
        <Button disabled={!hours.canSave} onClick={hours.save}>
          {hours.saving ? t("saving") : t("save")}
        </Button>
      </div>
    </Card>
  );
}

function DayCountCard({ hours }: { hours: Hours }) {
  const t = useTranslations("iskurHours.dayCount");
  const tDays = useTranslations("iskurOnboarding.days");
  return (
    <Card labelledBy="iskur-hours-days" className="flex flex-col gap-3">
      <h2 id="iskur-hours-days" className="type-title-card text-text-primary">
        {t("title")}
      </h2>
      <p className="type-body-sm text-text-secondary">
        {t("current", { days: hours.placedDays ?? 0 })}
      </p>
      <p className="type-body-sm text-text-secondary">{t("intro")}</p>
      <div role="group" aria-label={t("pick")} className="flex flex-wrap gap-2">
        {hours.dayOptions.map((days) => {
          const selected = hours.wantedDays === days;
          return (
            <button
              key={days}
              type="button"
              aria-pressed={selected}
              onClick={() => hours.setWantedDays(selected ? null : days)}
              className={`inline-flex h-9 items-center rounded-full border px-3 type-label focus-visible:outline-2 focus-visible:outline-border-selected ${
                selected
                  ? "border-border-selected bg-background-selected text-text-accent"
                  : "border-border-default bg-background-surface text-text-primary"
              }`}
            >
              {tDays("option", { days })}
            </button>
          );
        })}
      </div>
      <Button
        variant={ButtonVariant.Secondary}
        size={ButtonSize.Small}
        className="self-start"
        disabled={hours.wantedDays === null || hours.asking}
        onClick={hours.askDayCount}
      >
        {hours.asking ? t("sending") : t("send")}
      </Button>
    </Card>
  );
}
