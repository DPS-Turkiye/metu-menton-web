// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { Card } from "@/components/ia/card";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import { WEEK_STATUS_TONES } from "@/components/student/iskur/week-status";
import {
  useReportDayLabel,
  useReportDuration,
} from "@/hooks/use-report-format";
import type {
  IskurDayCounts,
  IskurLeaderQueueRow,
  IskurReportedDay,
  IskurReportFrequency,
} from "@/interfaces/iskur-weeks";
import { dayStanding } from "@/lib/iskur-weeks";
import { IskurDayStanding } from "@/types/iskur-weeks";

const STANDING_TONES: Record<IskurDayStanding, StatusTone> = {
  [IskurDayStanding.NotSent]: StatusTone.Neutral,
  [IskurDayStanding.Missed]: StatusTone.Error,
  [IskurDayStanding.Sent]: StatusTone.Success,
  [IskurDayStanding.Waiting]: StatusTone.Warning,
  [IskurDayStanding.Approved]: StatusTone.Success,
  [IskurDayStanding.RevisionRequested]: StatusTone.Info,
  [IskurDayStanding.Rejected]: StatusTone.Error,
};

export function IskurDayStandingBadge({
  day,
  frequency,
}: {
  day: IskurReportedDay;
  frequency: IskurReportFrequency;
}) {
  const t = useTranslations("iskurDays.standing");
  const standing = dayStanding(day, frequency);
  return (
    <StatusBadge tone={STANDING_TONES[standing]}>{t(standing)}</StatusBadge>
  );
}

/** Where a person of a review queue stands; a daily week with only unsent days is not sent, not "not started". */
export function IskurQueueStatusBadge({ row }: { row: IskurLeaderQueueRow }) {
  const t = useTranslations("iskurReview");
  const tDays = useTranslations("iskurDays.standing");
  if (row.status) {
    return (
      <StatusBadge tone={WEEK_STATUS_TONES[row.status]}>
        {t(`status.${row.status}`)}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone={StatusTone.Neutral}>
      {row.days?.missed ? tDays("missed") : t("notStarted")}
    </StatusBadge>
  );
}

/**
 * "3 gün gönderildi · 1 gün gönderilmedi", with the days not sent named where they are known; nothing in a weekly
 * program.
 */
export function IskurDayCountsLine({
  counts,
  missedDays = [],
}: {
  counts: IskurDayCounts | null;
  missedDays?: readonly string[];
}) {
  const t = useTranslations("iskurDays.counts");
  const dayLabel = useReportDayLabel();
  if (!counts) return null;
  return (
    <span className="block type-caption text-text-muted">
      {[
        t("sent", { count: counts.sent }),
        counts.waiting > 0 ? t("waiting", { count: counts.waiting }) : null,
        counts.approved > 0 ? t("approved", { count: counts.approved }) : null,
        counts.missed > 0 ? t("missed", { count: counts.missed }) : null,
      ]
        .filter((part) => part != null)
        .join(" · ")}
      {missedDays.length > 0 ? (
        <span className="block">
          {t("missedDays", { days: missedDays.map(dayLabel).join(", ") })}
        </span>
      ) : null}
    </span>
  );
}

/** The week's days with work, where each stands, and what the reviewer said; the intern's list links to each day. */
export function IskurDayList({
  days,
  frequency,
  hrefOf,
}: {
  days: readonly IskurReportedDay[];
  frequency: IskurReportFrequency;
  hrefOf?: (date: string) => string;
}) {
  const t = useTranslations("iskurDays.list");
  const dayLabel = useReportDayLabel();
  const duration = useReportDuration();
  return (
    <Card labelledBy="iskur-days" className="h-fit space-y-3">
      <h2 id="iskur-days" className="type-h3 text-text-primary">
        {t("title")}
      </h2>
      {days.length === 0 ? (
        <p className="type-body-sm text-text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {days.map((day) => {
            const minutes =
              day.totals.teamMinutes + day.totals.mentoringMinutes;
            return (
              <li key={day.date} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {hrefOf ? (
                    <Link
                      href={hrefOf(day.date)}
                      className="flex-1 type-label text-text-accent hover:underline"
                    >
                      {dayLabel(day.date)}
                    </Link>
                  ) : (
                    <span className="flex-1 type-label text-text-primary">
                      {dayLabel(day.date)}
                    </span>
                  )}
                  {minutes > 0 ? (
                    <span className="type-body-sm text-text-secondary">
                      {duration(minutes)}
                    </span>
                  ) : null}
                  <IskurDayStandingBadge day={day} frequency={frequency} />
                </div>
                {day.decision?.decidedBy ? (
                  <p className="type-caption text-text-muted">
                    {t("decidedBy", { name: day.decision.decidedBy.fullName })}
                  </p>
                ) : null}
                {day.decision?.reason ? (
                  <p className="whitespace-pre-line type-body-sm text-text-primary">
                    {day.decision.reason}
                  </p>
                ) : null}
                {day.objection ? (
                  <p className="rounded-card bg-background-subtle p-3 type-body-sm text-text-primary">
                    {t("objection", { text: day.objection.text })}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
