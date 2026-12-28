// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import { ISKUR_FIELD_CLASS } from "@/components/student/iskur-ui";
import { IskurDayCountsLine } from "@/components/student/iskur/day-log";
import {
  useIskurWeekTracking,
  type IskurWeekTrackingView,
} from "@/hooks/use-iskur-week-tracking";
import {
  IskurWeekReviewerKind,
  IskurWeekTrackingState,
  type IskurTrackedWeek,
  type IskurWeekPerson,
  type IskurWeekTracking,
  type IskurWeekTrackingRow,
} from "@/interfaces/iskur-weeks";
import { IskurTeamRole } from "@/interfaces/iskur-workspace";
import { ISKUR_WEEK_TRACKING_ANCHOR, isLate } from "@/lib/iskur-week-tracking";
import { iskurWeekLabel } from "@/lib/iskur-weeks";

const STATE_TONES: Record<IskurWeekTrackingState, StatusTone> = {
  [IskurWeekTrackingState.NotExpected]: StatusTone.Neutral,
  [IskurWeekTrackingState.NotSent]: StatusTone.Neutral,
  [IskurWeekTrackingState.Waiting]: StatusTone.Warning,
  [IskurWeekTrackingState.Approved]: StatusTone.Success,
  [IskurWeekTrackingState.RevisionRequested]: StatusTone.Info,
  [IskurWeekTrackingState.Rejected]: StatusTone.Error,
};

/**
 * "Haftalık kayıtlar" on the İŞKUR tab (18 Dec): every placed intern's this week and last week, on whom a sent week
 * waits, and what the reviewer decided. A member's week stays with their leader; the coordinators see it here and
 * open it read-only. The leaders' own weeks are decided on the queue page this card links to.
 */
export function IskurWeekTrackingCard({ programId }: { programId: string }) {
  const t = useTranslations("iskurWeekTracking");
  const state = useIskurWeekTracking(programId);
  return (
    <div id={ISKUR_WEEK_TRACKING_ANCHOR} className="scroll-mt-24">
      <Card labelledBy="iskur-week-tracking" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="iskur-week-tracking"
              className="type-title-card text-text-primary"
            >
              {t("title")}
            </h2>
            <p className="type-body-sm text-text-secondary">{t("hint")}</p>
          </div>
          <Button
            size={ButtonSize.Small}
            variant={ButtonVariant.Ghost}
            href={state.queueHref}
          >
            {t("queueLink")}
          </Button>
        </div>
        {state.failed ? (
          <p role="alert" className="type-body-sm text-status-error-text">
            {t("loadFailed")}
          </p>
        ) : !state.tracking ? (
          <p role="status" className="type-body-sm text-text-muted">
            {t("loading")}
          </p>
        ) : state.tracking.rows.length === 0 ? (
          <p className="type-body-sm text-text-muted">{t("empty")}</p>
        ) : (
          <TrackingBody state={state} tracking={state.tracking} />
        )}
      </Card>
    </div>
  );
}

function TrackingBody({
  state,
  tracking,
}: {
  state: IskurWeekTrackingView;
  tracking: IskurWeekTracking;
}) {
  const t = useTranslations("iskurWeekTracking");
  const locale = useLocale();
  return (
    <>
      <Filters state={state} tracking={tracking} />
      {state.rows.length === 0 ? (
        <p className="type-body-sm text-text-muted">{t("noMatch")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table
            aria-labelledby="iskur-week-tracking"
            className="w-full min-w-[720px] text-left type-body-sm"
          >
            <thead>
              <tr className="border-b border-border-subtle text-text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("columns.intern")}
                </th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("columns.reviewer")}
                </th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("columns.lastWeek", {
                    week: iskurWeekLabel(tracking.lastWeek, locale),
                  })}
                </th>
                <th scope="col" className="py-2 font-medium">
                  {t("columns.thisWeek", {
                    week: iskurWeekLabel(tracking.thisWeek, locale),
                  })}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {state.rows.map((row) => (
                <Row
                  key={row.userId}
                  row={row}
                  state={state}
                  tracking={tracking}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tracking.olderWaiting.length > 0 ? (
        <div className="space-y-2">
          <h3 className="type-label text-text-primary">{t("older.title")}</h3>
          <ul className="space-y-1">
            {tracking.olderWaiting.map((week) => (
              <li
                key={week.weekId}
                className="flex flex-wrap items-center gap-2 type-body-sm text-text-secondary"
              >
                <span className="text-text-primary">{week.fullName}</span>
                <span>
                  {t("older.line", {
                    week: iskurWeekLabel(week.weekStart, locale),
                    days: week.waitingDays,
                  })}
                </span>
                <span>
                  <ReviewerText
                    kind={week.reviewerKind}
                    reviewers={week.reviewers}
                  />
                </span>
                <Link
                  href={state.weekHref(week.weekId)}
                  aria-label={t("openWeek", {
                    name: week.fullName,
                    week: iskurWeekLabel(week.weekStart, locale),
                  })}
                  className="type-label-sm text-text-accent hover:underline"
                >
                  {t("open")}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

function Filters({
  state,
  tracking,
}: {
  state: IskurWeekTrackingView;
  tracking: IskurWeekTracking;
}) {
  const t = useTranslations("iskurWeekTracking.filters");
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex min-w-[200px] flex-col gap-1 type-label-sm text-text-secondary">
        {t("team")}
        <select
          className={ISKUR_FIELD_CLASS}
          value={state.filter.teamId ?? ""}
          onChange={(event) => {
            state.setTeam(event.target.value || null);
          }}
        >
          <option value="">{t("allTeams")}</option>
          {tracking.teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-[200px] flex-col gap-1 type-label-sm text-text-secondary">
        {t("leader")}
        <select
          className={ISKUR_FIELD_CLASS}
          value={state.filter.leaderId ?? ""}
          onChange={(event) => {
            state.setLeader(event.target.value || null);
          }}
        >
          <option value="">{t("allLeaders")}</option>
          {tracking.leaders.map((leader) => (
            <option key={leader.userId} value={leader.userId}>
              {leader.fullName}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 py-3 type-body-sm text-text-primary">
        <input
          type="checkbox"
          checked={state.filter.problemsOnly}
          onChange={(event) => {
            state.setProblemsOnly(event.target.checked);
          }}
        />
        {t("problemsOnly")}
      </label>
      {state.filtered ? (
        <Button
          size={ButtonSize.Small}
          variant={ButtonVariant.Ghost}
          onClick={state.clearFilter}
        >
          {t("clear")}
        </Button>
      ) : null}
    </div>
  );
}

function Row({
  row,
  state,
  tracking,
}: {
  row: IskurWeekTrackingRow;
  state: IskurWeekTrackingView;
  tracking: IskurWeekTracking;
}) {
  const t = useTranslations("iskurWeekTracking");
  const locale = useLocale();
  return (
    <tr className="align-top">
      <th scope="row" className="py-3 pr-3 text-left font-normal">
        <span className="block type-label text-text-primary">
          {row.fullName}
          {row.role === IskurTeamRole.Leader ? (
            <span className="ml-2 type-caption text-text-accent">
              {t("leaderTag")}
            </span>
          ) : null}
        </span>
        <span className="block type-caption text-text-muted">
          {state.teamName(row.teamId)}
        </span>
      </th>
      <td className="py-3 pr-3 text-text-secondary">
        <ReviewerText kind={row.reviewerKind} reviewers={row.reviewers} />
      </td>
      <td className="py-3 pr-3">
        <WeekCell
          week={row.lastWeek}
          waitDays={tracking.waitDays}
          state={state}
          openLabel={t("openWeek", {
            name: row.fullName,
            week: iskurWeekLabel(tracking.lastWeek, locale),
          })}
        />
      </td>
      <td className="py-3">
        <WeekCell
          week={row.thisWeek}
          waitDays={tracking.waitDays}
          state={state}
          openLabel={t("openWeek", {
            name: row.fullName,
            week: iskurWeekLabel(tracking.thisWeek, locale),
          })}
        />
      </td>
    </tr>
  );
}

function WeekCell({
  week,
  waitDays,
  state,
  openLabel,
}: {
  week: IskurTrackedWeek;
  waitDays: number;
  state: IskurWeekTrackingView;
  openLabel: string;
}) {
  const t = useTranslations("iskurWeekTracking");
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="flex flex-wrap items-center gap-1">
        <StatusBadge
          tone={
            isLate(week, waitDays) ? StatusTone.Error : STATE_TONES[week.state]
          }
        >
          {t(`state.${week.state}`)}
        </StatusBadge>
        {week.objected ? (
          <StatusBadge tone={StatusTone.Warning}>{t("objected")}</StatusBadge>
        ) : null}
      </span>
      {week.state === IskurWeekTrackingState.Waiting ? (
        <span className="type-caption text-text-muted">
          {t("waitingDays", { days: week.waitingDays })}
        </span>
      ) : null}
      <IskurDayCountsLine counts={week.days} />
      {week.decidedBy ? (
        <span className="type-caption text-text-muted">
          {t("decidedBy", { name: week.decidedBy.fullName })}
        </span>
      ) : null}
      {week.weekId ? (
        <Link
          href={state.weekHref(week.weekId)}
          aria-label={openLabel}
          className="type-label-sm text-text-accent hover:underline"
        >
          {t("open")}
        </Link>
      ) : null}
    </div>
  );
}

/** "Koordinatör" when the coordinators review the week, otherwise the reviewing leaders' names. */
function ReviewerText({
  kind,
  reviewers,
}: {
  kind: IskurWeekReviewerKind;
  reviewers: readonly IskurWeekPerson[];
}) {
  const t = useTranslations("iskurWeekTracking");
  return kind === IskurWeekReviewerKind.Coordinator
    ? t("coordinators")
    : reviewers.map((reviewer) => reviewer.fullName).join(", ");
}
