// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { EmptyNote, Panel, QueryNotice } from "@/components/admin/admin-ui";
import { useOdtuUnitName } from "@/hooks/use-odtu-unit-name";
import { useProgramStatistics } from "@/hooks/use-program-statistics";
import { SessionsExportFormat } from "@/interfaces/program-report";
import {
  ParticipantActivityFilter,
  ProgramParticipantRole,
  type ProgramStatisticsMentorLoad,
  type ProgramStatisticsRow,
  type ProgramStatisticsSummary,
} from "@/interfaces/program-statistics";
import {
  isMentorAtCapacity,
  ParticipantRoleFilter,
} from "@/lib/program-statistics";
import { formatDateTime } from "@/lib/utils";

const buttonClass =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#22262b] disabled:pointer-events-none disabled:text-[#aeb4bc]";
const inputClass =
  "h-9 w-full max-w-[280px] rounded-xl border border-[#e4e7ea] bg-white px-3 text-[13px] text-[#22262b] outline-none focus:border-[#26a4ff]";

const ROLE_FILTERS: readonly ParticipantRoleFilter[] = [
  ParticipantRoleFilter.All,
  ParticipantRoleFilter.Students,
  ParticipantRoleFilter.PeerMentors,
];

const ACTIVITY_FILTERS: readonly ParticipantActivityFilter[] = [
  ParticipantActivityFilter.All,
  ParticipantActivityFilter.NotTaking,
  ParticipantActivityFilter.NotGiving,
  ParticipantActivityFilter.Neither,
];

function pillClass(active: boolean) {
  return `inline-flex h-8 items-center rounded-full px-3 text-[12.5px] font-medium ${
    active
      ? "bg-[#22262b] text-white"
      : "border border-[#e9ecef] bg-white text-[#676e78]"
  }`;
}

function SummaryStrip({ summary }: { summary: ProgramStatisticsSummary }) {
  const t = useTranslations("programReport.statistics");
  const locale = useLocale();
  const hours = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Panel>
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#858c96]">
            {t("kpi.participantsTitle")}
          </p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#22262b]">
            {summary.totalParticipants}
          </p>
          <p className="mt-1 text-[12px] text-[#676e78]">
            {t("kpi.participantsDetail", {
              students: summary.studentCount,
              mentors: summary.peerMentorCount,
            })}
          </p>
        </div>
      </Panel>
      <Panel>
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#858c96]">{t("kpi.requestsTitle")}</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#22262b]">
            {summary.requestsSent}
          </p>
          <p className="mt-1 text-[12px] text-[#676e78]">
            {t("kpi.requestsDetail", {
              accepted: summary.requestsAccepted,
              open: summary.requestsOpen,
              declined: summary.requestsDeclined,
            })}
          </p>
          {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
          {summary.requestsHandMatched > 0 ? (
            <p className="mt-0.5 text-[12px] text-[#676e78]">
              {t("handMatched", { count: summary.requestsHandMatched })}
            </p>
          ) : null}
        </div>
      </Panel>
      <Panel>
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#858c96]">{t("kpi.sessionsTitle")}</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#22262b]">
            {summary.sessionsHeld}
          </p>
          <p className="mt-1 text-[12px] text-[#676e78]">
            {t("kpi.sessionsDetail", {
              scheduled: summary.sessionsScheduled,
              cancelled: summary.sessionsCancelled,
            })}
          </p>
        </div>
      </Panel>
      <Panel>
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#858c96]">{t("kpi.durationTitle")}</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#22262b]">
            {t("minutesValue", { minutes: summary.totalMinutes })}
          </p>
          <p className="mt-1 text-[12px] text-[#676e78]">
            {t("hoursValue", {
              hours: hours.format(summary.totalMinutes / 60),
            })}
          </p>
        </div>
      </Panel>
    </div>
  );
}

function MentorLoadCell({
  load,
}: {
  load: ProgramStatisticsMentorLoad | null;
}) {
  const t = useTranslations("programReport.statistics");
  if (!load) {
    return <span className="text-[#aeb4bc]">—</span>;
  }
  const atCapacity = isMentorAtCapacity(load);
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={
            atCapacity ? "font-medium text-[#a35c00]" : "text-[#22262b]"
          }
        >
          {load.menteeCapacity !== null
            ? t("loadWithCapacity", {
                active: load.activeMentees,
                capacity: load.menteeCapacity,
              })
            : t("loadNoCapacity", { active: load.activeMentees })}
        </span>
        {!load.acceptingRequests ? (
          <span className="inline-flex rounded-full bg-[#fff4e5] px-2 py-0.5 text-[11px] font-medium text-[#a35c00]">
            {t("paused")}
          </span>
        ) : null}
      </div>
      {load.openIncomingRequests > 0 ? (
        <p className="text-[11.5px] text-[#676e78]">
          {t("incomingOpen", { count: load.openIncomingRequests })}
        </p>
      ) : null}
    </div>
  );
}

/** One participant's line; its own component so a row action (such as a hand match) can be added in one place. */
function ParticipantStatisticsRow({
  person,
}: {
  person: ProgramStatisticsRow;
}) {
  const unitName = useOdtuUnitName();
  const t = useTranslations("programReport.statistics");
  const locale = useLocale();
  const peerMentor = person.role === ProgramParticipantRole.PeerMentor;
  return (
    <tr className="border-t border-[#f1f3f5] align-top">
      <th scope="row" className="px-5 py-2.5 text-left font-normal">
        <div className="font-medium text-[#22262b]">{person.fullName}</div>
        <div className="text-[12px] text-[#676e78]">{person.email}</div>
        {person.department ? (
          <div className="text-[11.5px] text-[#858c96]">
            {unitName(person.department)}
          </div>
        ) : null}
      </th>
      <td className="px-4 py-2.5 whitespace-nowrap">
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
            peerMentor
              ? "bg-[#eaf5ff] text-[#0c5fa8]"
              : "bg-[#f4f5f7] text-[#525860]"
          }`}
        >
          {t(`roles.${person.role}`)}
        </span>
      </td>
      <td className="px-4 py-2.5 text-right whitespace-nowrap">
        <div className="font-medium text-[#22262b]">{person.requests.sent}</div>
        <div className="text-[11.5px] text-[#676e78]">
          {t("requestsBreakdown", {
            accepted: person.requests.accepted,
            declined: person.requests.declined,
            open: person.requests.open,
          })}
        </div>
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {person.requests.handMatched > 0 ? (
          <div className="text-[11.5px] text-[#676e78]">
            {t("handMatched", { count: person.requests.handMatched })}
          </div>
        ) : null}
      </td>
      <td className="px-4 py-2.5 text-right whitespace-nowrap">
        <div className="font-medium text-[#22262b]">
          {t("sessionsHeldCount", { held: person.sessions.held })}
        </div>
        <div className="text-[11.5px] text-[#676e78]">
          {t("sessionsBreakdown", {
            scheduled: person.sessions.scheduled,
            cancelled: person.sessions.cancelled,
          })}
        </div>
      </td>
      <td className="px-4 py-2.5 text-right whitespace-nowrap text-[#22262b]">
        {t("minutesValue", { minutes: person.sessions.minutes })}
      </td>
      <td className="px-4 py-2.5 whitespace-nowrap text-[#676e78]">
        {person.lastSessionAt
          ? formatDateTime(person.lastSessionAt, locale)
          : "—"}
      </td>
      <td className="px-4 py-2.5 whitespace-nowrap">
        <div className="text-[#22262b]">
          {t("mentoringTaken", { count: person.mentoring.sessionsTaken })}
        </div>
        {peerMentor ? (
          <div className="text-[11.5px] text-[#676e78]">
            {t("mentoringGiven", { count: person.mentoring.sessionsGiven })}
          </div>
        ) : null}
      </td>
      <td className="px-5 py-2.5">
        <MentorLoadCell load={person.mentorLoad} />
      </td>
    </tr>
  );
}

/** Per-participant activity dashboard for coordinators and admins: requests, sessions, minutes, mentor load, and export. */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function ProgramStatisticsSection({ programId }: { programId: string }) {
  const t = useTranslations("programReport.statistics");
  const titleId = useId();
  const activityHintId = useId();
  const stats = useProgramStatistics(programId);
  const data = stats.data;

  return (
    <section aria-labelledby={titleId} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-[20px] font-semibold text-[#22262b]">
            {t("title")}
          </h2>
          <p className="mt-1 max-w-[620px] text-[12.5px] text-[#676e78]">
            {t("hint")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!stats.canExport}
            aria-busy={stats.isExporting}
            onClick={() => stats.exportFile(SessionsExportFormat.Xlsx)}
            className={buttonClass}
          >
            {t("downloadXlsx")}
          </button>
          <button
            type="button"
            disabled={!stats.canExport}
            aria-busy={stats.isExporting}
            onClick={() => stats.exportFile(SessionsExportFormat.Csv)}
            className={buttonClass}
          >
            {t("downloadCsv")}
          </button>
        </div>
      </div>

      {!data ? (
        <QueryNotice
          isLoading={stats.query.isLoading}
          error={stats.query.error}
        />
      ) : (
        <>
          <SummaryStrip summary={data.summary} />

          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ecef] px-5 py-3">
              <div
                role="group"
                aria-label={t("roleFilterLabel")}
                className="flex flex-wrap items-center gap-2"
              >
                {ROLE_FILTERS.map((filter) => {
                  const active = stats.role === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      aria-pressed={active}
                      onClick={() => stats.setRole(filter)}
                      className={pillClass(active)}
                    >
                      {t(`filters.${filter}`)}
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-[#676e78]">
                <span className="sr-only">{t("searchLabel")}</span>
                <input
                  type="search"
                  value={stats.search}
                  onChange={(event) => stats.setSearch(event.target.value)}
                  placeholder={t("searchPlaceholder")}
                  className={inputClass}
                />
              </label>
            </div>

            {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
            <div className="space-y-2 border-b border-[#e9ecef] px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label={t("activityFilterLabel")}
                  aria-describedby={
                    stats.isActivityFiltered ? activityHintId : undefined
                  }
                  className="flex flex-wrap items-center gap-2"
                >
                  {ACTIVITY_FILTERS.map((filter) => {
                    const active = stats.activity === filter;
                    return (
                      <button
                        key={filter}
                        type="button"
                        aria-pressed={active}
                        onClick={() => stats.setActivity(filter)}
                        className={pillClass(active)}
                      >
                        {t(`activityFilters.${filter}`)}
                      </button>
                    );
                  })}
                </div>
                <p
                  role="status"
                  aria-atomic="true"
                  className="text-[12.5px] font-medium text-[#22262b]"
                >
                  {t("shownCount", {
                    shown: stats.participants.length,
                    total: stats.totalCount,
                  })}
                </p>
              </div>
              {stats.isActivityFiltered ? (
                <p id={activityHintId} className="text-[11.5px] text-[#676e78]">
                  {t("activityHint")}
                </p>
              ) : null}
              {stats.isSearching ? (
                <p className="text-[11.5px] text-[#676e78]">
                  {t("exportIgnoresSearch")}
                </p>
              ) : null}
            </div>

            {data.participants.length === 0 ? (
              <EmptyNote>{t("empty")}</EmptyNote>
            ) : stats.participants.length === 0 ? (
              <EmptyNote>{t("noMatches")}</EmptyNote>
            ) : (
              <div className="overflow-x-auto">
                <table
                  aria-labelledby={titleId}
                  className="w-full min-w-[1080px] text-left text-[13px]"
                >
                  <thead className="text-[12px] text-[#858c96]">
                    <tr>
                      <th scope="col" className="px-5 py-2 font-medium">
                        {t("columns.participant")}
                      </th>
                      <th scope="col" className="px-4 py-2 font-medium">
                        {t("columns.role")}
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2 text-right font-medium"
                      >
                        {t("columns.requests")}
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2 text-right font-medium"
                      >
                        {t("columns.sessions")}
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2 text-right font-medium"
                      >
                        {t("columns.minutes")}
                      </th>
                      <th scope="col" className="px-4 py-2 font-medium">
                        {t("columns.lastSession")}
                      </th>
                      <th scope="col" className="px-4 py-2 font-medium">
                        {t("columns.mentoring")}
                      </th>
                      <th scope="col" className="px-5 py-2 font-medium">
                        {t("columns.mentorLoad")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.participants.map((person) => (
                      <ParticipantStatisticsRow
                        key={person.userId}
                        person={person}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </section>
  );
}
