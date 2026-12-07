"use client";

import { Plus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { TimeField } from "@/components/iskur/time-field";
import { ISKUR_FIELD_CLASS } from "@/components/student/iskur-ui";
import type { Weekday } from "@/interfaces/mentor";
import { formatHours } from "@/lib/iskur-onboarding";
import type { IskurRangeRow } from "@/types/iskur-onboarding";

/** What the day table reads and calls: the onboarding wizard, or a placed intern's hours editor. */
export interface DayTableModel {
  scheduledDays: Weekday[];
  unscheduledDays: Weekday[];
  rowsOf: (day: Weekday) => IskurRangeRow[];
  canAddRange: (day: Weekday) => boolean;
  dayMinutes: (day: Weekday) => number;
  addDay: (day: Weekday) => void;
  removeDay: (day: Weekday) => void;
  addRange: (day: Weekday) => void;
  updateRange: (key: string, patch: { start?: string; end?: string }) => void;
  removeRange: (key: string) => void;
}

/**
 * "2 · Saatlerini takvim günlerine dağıt" (Figma 590:25673): one row per day with typed 24-hour ranges, the
 * day's total and an × for the day; days not added yet come from "+ Gün ekle".
 */
export function DayTable({ model }: { model: DayTableModel }) {
  const t = useTranslations("iskurOnboarding.days");
  const locale = useLocale();
  const [picking, setPicking] = useState(false);
  const hours = (minutes: number) => formatHours(minutes, locale);
  const fieldClass = `${ISKUR_FIELD_CLASS} h-10 w-[72px]! px-2! py-0! text-center`;
  return (
    <div className="flex flex-col rounded-[16px] border border-border-default px-5 py-1">
      {model.scheduledDays.length === 0 ? (
        <p className="border-b border-border-default py-3 type-body-sm text-text-muted">
          {t("noDays")}
        </p>
      ) : null}
      {model.scheduledDays.map((day) => {
        const dayName = t(`long.${day}`);
        const ranges = model.rowsOf(day);
        return (
          <div
            key={day}
            role="group"
            aria-label={dayName}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border-default py-3"
          >
            <p className="w-24 type-label text-text-primary">{dayName}</p>
            <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-2">
              {ranges.map((row, index) => (
                <div key={row.key} className="flex items-center gap-1.5">
                  <TimeField
                    value={row.start}
                    onChange={(start) => model.updateRange(row.key, { start })}
                    label={t("start", { day: dayName, range: index + 1 })}
                    placeholder={t("timePlaceholder")}
                    className={fieldClass}
                  />
                  <span aria-hidden className="type-label text-text-muted">
                    –
                  </span>
                  <TimeField
                    value={row.end}
                    onChange={(end) => model.updateRange(row.key, { end })}
                    label={t("end", { day: dayName, range: index + 1 })}
                    placeholder={t("timePlaceholder")}
                    className={fieldClass}
                  />
                  {index > 0 ? (
                    <button
                      type="button"
                      aria-label={t("removeRange", {
                        day: dayName,
                        range: index + 1,
                      })}
                      onClick={() => model.removeRange(row.key)}
                      className="grid size-8 place-items-center rounded-[8px] text-text-muted hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-selected"
                    >
                      <X aria-hidden className="size-4" />
                    </button>
                  ) : null}
                </div>
              ))}
              {model.canAddRange(day) ? (
                <button
                  type="button"
                  onClick={() => model.addRange(day)}
                  className="inline-flex h-9 items-center gap-1 type-button-sm text-text-accent focus-visible:outline-2 focus-visible:outline-border-selected"
                >
                  <Plus aria-hidden className="size-4" />
                  {t("addRange")}
                </button>
              ) : null}
            </div>
            <p className="ml-auto type-label text-text-secondary">
              {t("dayHours", { hours: hours(model.dayMinutes(day)) })}
            </p>
            <button
              type="button"
              aria-label={t("removeDay", { day: dayName })}
              onClick={() => model.removeDay(day)}
              className="grid h-9 w-[46px] place-items-center rounded-[12px] border border-border-default text-text-primary hover:bg-background-subtle focus-visible:outline-2 focus-visible:outline-border-selected"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        );
      })}
      {model.unscheduledDays.length > 0 ? (
        <div className="flex flex-col gap-2 py-3">
          <button
            type="button"
            aria-expanded={picking}
            onClick={() => setPicking((current) => !current)}
            className="inline-flex h-9 items-center gap-1 self-start type-button-sm text-text-accent focus-visible:outline-2 focus-visible:outline-border-selected"
          >
            <Plus aria-hidden className="size-4" />
            {t("addDay", {
              days: model.unscheduledDays
                .map((day) => t(`long.${day}`))
                .join(", "),
            })}
          </button>
          {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
          {picking ? (
            <div
              role="group"
              aria-label={t("addDayPick")}
              className="flex flex-wrap gap-2"
            >
              {model.unscheduledDays.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    model.addDay(day);
                    setPicking(false);
                  }}
                  className="inline-flex h-9 items-center rounded-full border border-border-default bg-background-surface px-3 type-label text-text-primary hover:bg-background-subtle focus-visible:outline-2 focus-visible:outline-border-selected"
                >
                  {t(`long.${day}`)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
