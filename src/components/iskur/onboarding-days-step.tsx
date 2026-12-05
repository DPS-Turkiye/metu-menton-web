"use client";

import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useId } from "react";

import { Card } from "@/components/ia/card";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import { DayTable } from "@/components/iskur/day-table";
import { ISKUR_FIELD_CLASS } from "@/components/student/iskur-ui";
import type { useIskurOnboarding } from "@/hooks/use-iskur-onboarding";
import { formatHours } from "@/lib/iskur-onboarding";
import {
  defaultMentoringMinutes,
  ISKUR_MINUTES_PER_DAY,
  ISKUR_WEEKLY_DAYS,
} from "@/lib/iskur-workspace";

type Wizard = ReturnType<typeof useIskurOnboarding>;

/** 02 · Görev günleri (Figma 286:283): days a week, the hours of each day, and the İŞKUR days left. */
export function OnboardingDaysStep({ wizard }: { wizard: Wizard }) {
  const t = useTranslations("iskurOnboarding.days");
  const locale = useLocale();
  const priorId = useId();
  const priorHelpId = useId();
  const form = wizard.form;
  const context = wizard.context;
  if (!form || !context) return null;
  const hours = (minutes: number) => formatHours(minutes, locale);
  const enough = wizard.remainingDays >= wizard.neededDays;

  return (
    <>
      <header className="flex flex-col gap-1.5">
        <h1 className="type-h2 text-text-primary">{t("title")}</h1>
        <p className="type-body text-text-secondary">{t("intro")}</p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="flex flex-col gap-4">
            <h2 className="type-title-card text-text-primary">
              {t("countTitle")}
            </h2>
            <div
              role="group"
              aria-label={t("countTitle")}
              className="grid gap-3 sm:grid-cols-3"
            >
              {ISKUR_WEEKLY_DAYS.map((days) => {
                const selected = form.weeklyDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => wizard.setWeeklyDays(days)}
                    className={`flex flex-col gap-1 rounded-[12px] p-4 text-left focus-visible:outline-2 focus-visible:outline-border-selected ${
                      selected
                        ? "border-2 border-border-selected bg-background-selected"
                        : "border border-border-default bg-background-surface"
                    }`}
                  >
                    <span
                      className={`type-h4 ${selected ? "text-text-accent" : "text-text-primary"}`}
                    >
                      {t("option", { days })}
                    </span>
                    <span className="type-body-sm text-text-secondary">
                      {t("optionHours", {
                        hours: hours(days * ISKUR_MINUTES_PER_DAY),
                      })}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="type-caption text-text-muted">{t("leaderHint")}</p>
          </Card>

          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="flex-1 type-title-card text-text-primary">
                {t("hoursTitle")}
              </h2>
              <span className="inline-flex h-8 items-center rounded-full bg-background-subtle px-3 type-label-sm text-text-secondary">
                {t("calendarDays", { count: wizard.scheduledDays.length })}
              </span>
            </div>
            <p className="type-body-sm text-text-secondary">
              {t("hoursIntro")}
            </p>
            <DayTable model={wizard} />
            {wizard.scheduleOverlaps ? (
              <p role="alert" className="type-body-sm text-status-error-text">
                {t("overlap")}
              </p>
            ) : null}
            <p className="type-caption text-text-muted">{t("totalHint")}</p>
            <InlineAlert tone={StatusTone.Info} title={t("alertTitle")}>
              {t("alertBody")}
            </InlineAlert>
          </Card>

          <Card className="flex flex-col gap-4">
            <h2 className="type-title-card text-text-primary">
              {t("rightsTitle")}
            </h2>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex flex-1 flex-col gap-2">
                <label
                  htmlFor={priorId}
                  className="type-label text-text-primary"
                >
                  {t("priorLabel")}
                </label>
                <input
                  id={priorId}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={context.maxIskurDays}
                  value={form.priorIskurDays ?? ""}
                  aria-describedby={priorHelpId}
                  onChange={(event) => wizard.setPriorDays(event.target.value)}
                  className={`${ISKUR_FIELD_CLASS} h-12`}
                />
                <p
                  id={priorHelpId}
                  className="flex items-center gap-1 type-caption text-text-secondary"
                >
                  <Image
                    src="/ia/profile/info-alt.svg"
                    alt=""
                    width={16}
                    height={16}
                  />
                  {t("priorHelp", { max: context.maxIskurDays })}
                </p>
              </div>
              <div
                className={`flex flex-col gap-0.5 rounded-[12px] p-4 sm:w-[280px] ${
                  enough
                    ? "bg-status-success-bg text-status-success-text"
                    : "bg-status-warning-bg text-status-warning-text"
                }`}
              >
                <p className="type-label">
                  {t("remaining", { days: wizard.remainingDays })}
                </p>
                <p className="type-caption">
                  {t(enough ? "enough" : "notEnough", {
                    needed: wizard.neededDays,
                  })}
                </p>
              </div>
            </div>
          </Card>
        </div>
        {form.weeklyDays ? (
          <WeekSplit
            days={form.weeklyDays}
            calendarDays={wizard.scheduledDays.length}
            matches={wizard.scheduleMatches}
            done={wizard.totalMinutes}
            target={wizard.targetMinutes}
          />
        ) : null}
      </div>
    </>
  );
}

/**
 * "Haftalık özet" (Figma 5.2): the week's hours and how they divide between mentoring and team work by default. A side
 * card that stays in place while the step scrolls, on screens wide enough for it.
 */
function WeekSplit({
  days,
  calendarDays,
  matches,
  done,
  target,
}: {
  days: number;
  calendarDays: number;
  matches: boolean;
  done: number;
  target: number;
}) {
  const t = useTranslations("iskurOnboarding.days.summary");
  const locale = useLocale();
  const hours = (minutes: number) => formatHours(minutes, locale);
  const mentoring = defaultMentoringMinutes(days) ?? 0;
  const total = days * ISKUR_MINUTES_PER_DAY;
  const rows = [
    {
      key: "mentoring",
      minutes: mentoring,
      className: "bg-status-info-icon",
    },
    {
      key: "team",
      minutes: total - mentoring,
      className: "bg-action-accent",
    },
  ] as const;
  return (
    <Card
      labelledBy="iskur-week-split"
      className="flex flex-col gap-3 xl:sticky xl:top-6"
    >
      <h2
        id="iskur-week-split"
        className="type-overline text-text-secondary uppercase"
      >
        {t("title")}
      </h2>
      <p className="flex items-end gap-1.5">
        <span className="type-metric text-text-primary">{hours(done)}</span>
        <span className="type-body text-text-secondary">
          {t("of", { target: hours(target) })}
        </span>
      </p>
      {matches ? (
        <p className="type-body-sm text-status-success-text">
          {t("matches", { days, calendarDays })}
        </p>
      ) : null}
      <p className="type-label text-text-primary">{t("splitTitle")}</p>
      <div
        aria-hidden
        className="flex h-2 gap-0.5 overflow-hidden rounded-full"
      >
        {rows.map((row) => (
          <span
            key={row.key}
            className={row.className}
            style={{ width: `${String((row.minutes / total) * 100)}%` }}
          />
        ))}
      </div>
      <dl className="flex flex-col gap-2">
        {rows.map((row) => (
          <div key={row.key} className="flex items-center gap-2">
            <span
              aria-hidden
              className={`size-2.5 rounded-[3px] ${row.className}`}
            />
            <dt className="flex-1 type-body-sm text-text-secondary">
              {t(row.key)}
            </dt>
            <dd className="type-label text-text-primary">
              {t("hours", { hours: hours(row.minutes) })}
            </dd>
          </div>
        ))}
      </dl>
      <p className="type-caption text-text-muted">{t("note")}</p>
    </Card>
  );
}
