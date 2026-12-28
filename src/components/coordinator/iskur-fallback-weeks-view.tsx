// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { ProgramDetailFrame } from "@/components/coordinator/program-detail-frame";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import { IskurDayCountsLine } from "@/components/student/iskur/day-log";
import { IskurReviewView } from "@/components/student/iskur/review-view";
import { WEEK_STATUS_TONES } from "@/components/student/iskur/week-status";
import { useIskurFallbackQueue } from "@/hooks/use-iskur-review";
import { useReportDuration } from "@/hooks/use-report-format";
import { ProgramTab } from "@/lib/coordinator-program-detail";
import { iskurWorkspaceHref } from "@/lib/iskur-support-activities";
import { iskurFallbackQueueHref } from "@/lib/iskur-weeks";

/**
 * The weeks the program's coordinators review: every team leader's own week (18 Dec) and the weeks of members whose
 * team has no leader. One week at a time, from this week back; one row per person.
 */
export function IskurFallbackWeeksView({ programId }: { programId: string }) {
  return (
    <ProgramDetailFrame programId={programId} tab={ProgramTab.IskurTeams}>
      {() => <QueueBody programId={programId} />}
    </ProgramDetailFrame>
  );
}

function QueueBody({ programId }: { programId: string }) {
  const t = useTranslations("iskurReview.fallback");
  const tStatus = useTranslations("iskurReview.status");
  const duration = useReportDuration();
  const queue = useIskurFallbackQueue(programId);
  return (
    <div className="space-y-4">
      <Link
        href={iskurWorkspaceHref(programId)}
        className="type-label-sm text-text-accent hover:underline"
      >
        {t("back")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="type-h3 text-text-primary">{t("title")}</h2>
          <p className="type-body-sm text-text-secondary">{t("subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={queue.previousWeek}
            aria-label={t("previousWeek")}
            className="grid size-9 place-items-center rounded-full border border-border-default bg-background-surface hover:bg-background-subtle focus-visible:outline-2 focus-visible:outline-border-selected"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <span className="type-label text-text-primary">
            {queue.weekLabel}
          </span>
          <button
            type="button"
            onClick={queue.nextWeek}
            disabled={queue.isThisWeek}
            aria-label={t("nextWeek")}
            className="grid size-9 place-items-center rounded-full border border-border-default bg-background-surface hover:bg-background-subtle focus-visible:outline-2 focus-visible:outline-border-selected disabled:opacity-40"
          >
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      {queue.failed ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {t("failed")}
        </p>
      ) : queue.loading ? (
        <p role="status" className="type-body-sm text-text-muted">
          {t("loading")}
        </p>
      ) : queue.people.length === 0 ? (
        <p className="rounded-card border border-dashed border-border-default px-6 py-10 text-center type-body-sm text-text-secondary">
          {t("empty")}
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle overflow-hidden rounded-card border border-border-default bg-background-surface">
          {queue.people.map((row) => (
            <li
              key={row.userId}
              className="flex flex-wrap items-center gap-3 px-5 py-4"
            >
              <span className="min-w-0 flex-1">
                <span className="block type-label text-text-primary">
                  {row.fullName}
                </span>
                <span className="block type-caption text-text-muted">
                  {t("totals", {
                    team: duration(row.teamMinutes),
                    mentoring: duration(row.mentoringMinutes),
                  })}
                </span>
                <IskurDayCountsLine counts={row.days} />
              </span>
              <StatusBadge
                tone={
                  row.status
                    ? WEEK_STATUS_TONES[row.status]
                    : StatusTone.Neutral
                }
              >
                {row.status ? tStatus(row.status) : t("notStarted")}
              </StatusBadge>
              {row.weekId ? (
                <Link
                  href={queue.hrefOf(row.weekId)}
                  className="type-label-sm text-text-accent hover:underline"
                >
                  {t("open")}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function IskurFallbackWeekView({
  programId,
  weekId,
}: {
  programId: string;
  weekId: string;
}) {
  return (
    <ProgramDetailFrame programId={programId} tab={ProgramTab.IskurTeams}>
      {() => (
        <IskurReviewView
          reviewer={{ programId }}
          weekId={weekId}
          backHref={iskurFallbackQueueHref(programId)}
        />
      )}
    </ProgramDetailFrame>
  );
}
