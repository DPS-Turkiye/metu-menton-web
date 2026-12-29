// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { ArrowDown, ArrowUp, Equal, Minus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";

import { EmptyNote, Panel, QueryNotice } from "@/components/admin/admin-ui";
import {
  useManagementSummary,
  useManagementSummaryExport,
  useSummaryFileLanguage,
} from "@/hooks/use-management-summary";
import {
  IskurSummaryAccess,
  SummaryExportFormat,
  type ManagementSummary,
  type ManagementSummaryIskur,
  type ManagementSummaryPeer,
  type ManagementSummaryPeriod,
} from "@/interfaces/program-report";
import { Locale } from "@/lib/i18n";
import { occurrenceKeys } from "@/lib/keyed-list";
import { summaryHours, summaryMonthRange } from "@/lib/management-summary";
import { formatLongDate, formatLongDateRange } from "@/lib/utils";
import {
  ChangeDirection,
  SummaryNumber,
  SummaryUnit,
  type SummaryChange,
  type SummaryProgramDates,
  type SummaryTile,
} from "@/types/management-summary";

const selectClass =
  "h-9 rounded-xl border border-[#e4e7ea] bg-white px-3 text-[13px] text-[#22262b] outline-none focus:border-[#26a4ff]";
const buttonClass =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#22262b] disabled:pointer-events-none disabled:text-[#aeb4bc]";
const headClass = "px-4 py-2.5 font-medium";
const cellClass = "px-4 py-2.5 text-right text-[#22262b]";

const CHANGE_ICONS = {
  [ChangeDirection.Up]: ArrowUp,
  [ChangeDirection.Down]: ArrowDown,
  [ChangeDirection.Same]: Equal,
};

const NUMBERS = Object.values(SummaryNumber);
const ISKUR_ONLY: readonly SummaryNumber[] = [
  SummaryNumber.TeamHours,
  SummaryNumber.WeeklyLogs,
];
type FileLanguage = ReturnType<typeof useSummaryFileLanguage>;

const GENERAL_RULES = ["held", "noData", "comparison"] as const;

function useNumberFormat() {
  const locale = useLocale();
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  return {
    number: (value: number) => decimal.format(value),
    hours: (minutes: number) => decimal.format(summaryHours(minutes)),
    inUnit: (value: number, unit: SummaryUnit) =>
      unit === SummaryUnit.Percent
        ? percent.format(value / 100)
        : decimal.format(value),
  };
}

function ChangeLine({
  change,
  unit,
}: {
  change: SummaryChange | null;
  unit: SummaryUnit;
}) {
  const t = useTranslations("programReport.summary.change");
  const format = useNumberFormat();
  const Icon = change ? CHANGE_ICONS[change.direction] : Minus;
  const amount = format.number(change?.amount ?? 0);
  // A rate going from 70% to 75% is up 5 points, not up 5%.
  const shown = unit === SummaryUnit.Percent ? t("points", { amount }) : amount;
  return (
    <p className="mt-2 flex items-center gap-1 text-[12px] font-medium text-[#525860]">
      <Icon aria-hidden className="size-3.5" />
      {change ? t(change.direction, { amount: shown }) : t("none")}
    </p>
  );
}

function Tiles({
  tiles,
  details,
}: {
  tiles: SummaryTile[];
  details: Partial<Record<SummaryNumber, string[]>>;
}) {
  const t = useTranslations("programReport.summary");
  const format = useNumberFormat();
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <div
          key={tile.id}
          className="rounded-3xl border border-[#e9ecef] bg-white px-4 py-4 sm:px-5"
        >
          <dt className="text-[12px] text-[#676e78]">
            {t(`tiles.${tile.id}`)}
          </dt>
          <dd>
            <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#22262b]">
              {tile.value === null
                ? t("noData")
                : format.inUnit(tile.value, tile.unit)}
            </p>
            {details[tile.id]?.map((line) => (
              <p key={line} className="mt-1 text-[12px] text-[#676e78]">
                {line}
              </p>
            ))}
            <ChangeLine change={tile.change} unit={tile.unit} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function SummaryTable({
  title,
  columns,
  children,
}: {
  title: string;
  /** The first names the rows, the rest are numbers. */
  columns: string[];
  children: ReactNode;
}) {
  return (
    <Panel>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <caption className="px-4 pt-4 pb-2 text-left text-[14px] font-semibold text-[#22262b]">
            {title}
          </caption>
          <thead className="text-[12px] text-[#676e78]">
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={`${headClass} ${index === 0 ? "text-left" : "text-right"}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </Panel>
  );
}

function SummaryRow({ name, values }: { name: string; values: string[] }) {
  return (
    <tr className="border-t border-[#f1f3f5]">
      <th
        scope="row"
        className="px-4 py-2.5 text-left font-normal text-[#22262b]"
      >
        {name}
      </th>
      {values.map((value, column) => (
        // eslint-disable-next-line react/no-array-index-key -- a row's numbers never move between columns
        <td key={column} className={cellClass}>
          {value}
        </td>
      ))}
    </tr>
  );
}

function PeerNumbers({
  peer,
  tiles,
}: {
  peer: ManagementSummaryPeer;
  tiles: SummaryTile[];
}) {
  const t = useTranslations("programReport.summary");
  const tTopic = useTranslations("peerTopics");
  const format = useNumberFormat();
  const { rating, attendance, sessions } = peer;
  return (
    <div className="space-y-3">
      <h3 className="text-[16px] font-semibold text-[#22262b]">{t("peer")}</h3>
      <Tiles
        tiles={tiles}
        details={{
          [SummaryNumber.EnrolledStudents]: [t("details.enrolled")],
          [SummaryNumber.Rating]: [
            t("details.rated", {
              rated: rating.ratedSessions,
              held: rating.heldSessions,
            }),
          ],
          [SummaryNumber.Attendance]: [
            attendance.expected === null
              ? t("details.checkIns", { count: attendance.checkIns })
              : t("details.checkInsOfExpected", {
                  count: attendance.checkIns,
                  expected: attendance.expected,
                }),
          ],
        }}
      />
      <SummaryTable
        title={t("topics.title")}
        columns={[t("topics.topic"), t("topics.sessions"), t("topics.hours")]}
      >
        {sessions.topics.map((topic) => (
          <SummaryRow
            key={topic.category ?? "none"}
            name={topic.category ? tTopic(topic.category) : t("topics.none")}
            values={[
              format.number(topic.sessions),
              format.hours(topic.minutes),
            ]}
          />
        ))}
      </SummaryTable>
    </div>
  );
}

/** What the team hours are measured against, and what to know when reading them. */
function useTeamHoursDetails(hours: ManagementSummaryIskur["hours"]) {
  const t = useTranslations("programReport.summary.details");
  const locale = useLocale();
  const format = useNumberFormat();
  if (!hours) return [];
  const lines = [
    hours.targetMinutes === null
      ? t("noTarget")
      : t("target", { hours: format.hours(hours.targetMinutes) }),
    t("until", { day: formatLongDate(hours.countedTo, locale) }),
  ];
  if (hours.studentsWithoutWorkDays > 0) {
    lines.push(t("withoutWorkDays", { count: hours.studentsWithoutWorkDays }));
  }
  return lines;
}

function IskurNumbers({
  iskur,
  tiles,
}: {
  iskur: ManagementSummaryIskur;
  tiles: SummaryTile[];
}) {
  const t = useTranslations("programReport.summary");
  const format = useNumberFormat();
  const teamHours = useTeamHoursDetails(iskur.hours);
  const { logs, tasks } = iskur;
  // Teams of two units may share a name.
  const teamKeys = occurrenceKeys(tasks.map((team) => team.team));
  return (
    <div className="space-y-3">
      <h3 className="text-[16px] font-semibold text-[#22262b]">{t("iskur")}</h3>
      <Tiles
        tiles={tiles}
        details={{
          [SummaryNumber.TeamHours]: teamHours,
          [SummaryNumber.WeeklyLogs]: logs
            ? [
                t("details.logs", {
                  expected: logs.expected,
                  approved: logs.approved,
                }),
              ]
            : [],
        }}
      />
      {tasks.length === 0 ? (
        <Panel>
          <EmptyNote>{t("tasks.empty")}</EmptyNote>
        </Panel>
      ) : (
        <SummaryTable
          title={t("tasks.title")}
          columns={[
            t("tasks.team"),
            t("tasks.done"),
            t("tasks.open"),
            t("tasks.overdue"),
          ]}
        >
          {tasks.map((team, index) => (
            <SummaryRow
              key={teamKeys[index]}
              name={team.team}
              values={[team.done, team.open, team.overdue].map(format.number)}
            />
          ))}
        </SummaryTable>
      )}
    </div>
  );
}

/**
 * The days shown as files, in Turkish or English whatever the page is in: the summary to pass on, and apart from it
 * the list with people's names.
 */
function DownloadFiles({
  period,
  fileLanguage,
}: {
  period: ManagementSummaryPeriod;
  fileLanguage: FileLanguage;
}) {
  const t = useTranslations("programReport.summary.download");
  const file = useManagementSummaryExport(
    period.programId,
    period,
    fileLanguage.language,
  );
  const namesId = useId();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-[12px] text-[#676e78]">
          {t("language")}
          <select
            value={fileLanguage.language}
            onChange={(event) =>
              fileLanguage.chooseLanguage(event.target.value)
            }
            className={selectClass}
          >
            {Object.values(Locale).map((language) => (
              <option key={language} value={language}>
                {t(`languages.${language}`)}
              </option>
            ))}
          </select>
        </label>
        {Object.values(SummaryExportFormat).map((format) => (
          <button
            key={format}
            type="button"
            disabled={file.isPreparing}
            onClick={() => file.exportSummary(format)}
            className={buttonClass}
          >
            {t(`formats.${format}`)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={file.isPreparing}
          onClick={file.exportDetailList}
          aria-describedby={namesId}
          className={buttonClass}
        >
          {t("detailList")}
        </button>
        <p id={namesId} className="text-[12px] text-[#676e78]">
          {t("hasNames")}
        </p>
      </div>
    </div>
  );
}

/** The days counted, and the days (or the earlier semester) they are compared with. */
function PeriodLine({ period, previous }: ManagementSummary) {
  const t = useTranslations("programReport.summary");
  const locale = useLocale();
  const rangeOf = (days: ManagementSummaryPeriod) =>
    formatLongDateRange(days.from, days.countedTo ?? days.to, locale);
  const counted = [t("counted", { range: rangeOf(period) })];
  if (period.running) counted.push(t("running"));
  const comparedWith = () => {
    if (!previous) return t("noPrevious");
    const range = rangeOf(previous);
    if (previous.programId === period.programId) {
      return t("comparedWith", { range });
    }
    return t("comparedWithProgram", { program: previous.programName, range });
  };
  return (
    <div className="text-[12.5px] text-[#676e78]">
      <p>{counted.join(" ")}</p>
      <p>{comparedWith()}</p>
    </div>
  );
}

function HowCounted({ iskur }: { iskur: boolean }) {
  const t = useTranslations("programReport.summary");
  return (
    <details className="rounded-3xl border border-[#e9ecef] bg-white px-5 py-3.5 text-[13px]">
      <summary className="cursor-pointer font-medium text-[#22262b]">
        {t("how")}
      </summary>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-[#525860]">
        {GENERAL_RULES.map((rule) => (
          <li key={rule}>{t(`general.${rule}`)}</li>
        ))}
      </ul>
      <dl className="mt-3 grid gap-x-6 gap-y-3 md:grid-cols-2">
        {NUMBERS.filter((id) => iskur || !ISKUR_ONLY.includes(id)).map((id) => (
          <div key={id}>
            <dt className="font-medium text-[#22262b]">{t(`tiles.${id}`)}</dt>
            <dd className="text-[#525860]">{t(`rules.${id}`)}</dd>
          </div>
        ))}
        {iskur ? (
          <div>
            <dt className="font-medium text-[#22262b]">{t("tasks.title")}</dt>
            <dd className="text-[#525860]">{t("rules.tasks")}</dd>
          </div>
        ) : null}
      </dl>
    </details>
  );
}

/** Yönetim özeti: the program's totals for a month or its whole semester, against the period before. */
export function ManagementSummarySection({
  program,
}: {
  program: SummaryProgramDates & { id: string };
}) {
  const t = useTranslations("programReport.summary");
  const locale = useLocale();
  const titleId = useId();
  const view = useManagementSummary(program);
  // Kept here because the body goes away while another period loads, and the choice must not go with it.
  const fileLanguage = useSummaryFileLanguage();
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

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
        <label className="flex flex-col gap-1 text-[12px] text-[#676e78]">
          {t("period")}
          <select
            value={view.month ?? ""}
            onChange={(event) => view.choose(event.target.value)}
            className={selectClass}
          >
            {view.hasSemester ? (
              <option value="">{t("wholeSemester")}</option>
            ) : null}
            {view.months.map((month) => (
              <option key={month} value={month}>
                {monthName.format(new Date(summaryMonthRange(month).from))}
              </option>
            ))}
          </select>
        </label>
      </div>
      {view.summary ? (
        <SummaryBody
          summary={view.summary}
          peerTiles={view.peerTiles}
          iskurTiles={view.iskurTiles}
          fileLanguage={fileLanguage}
        />
      ) : (
        <QueryNotice
          isLoading={view.query.isLoading}
          error={view.query.error}
        />
      )}
    </section>
  );
}

function SummaryBody({
  summary,
  peerTiles,
  iskurTiles,
  fileLanguage,
}: {
  summary: ManagementSummary;
  peerTiles: SummaryTile[];
  iskurTiles: SummaryTile[];
  fileLanguage: FileLanguage;
}) {
  const t = useTranslations("programReport.summary");
  const { peer, iskur, iskurAccess } = summary.period;
  if (!peer) {
    return (
      <Panel>
        <EmptyNote>{t("outside")}</EmptyNote>
      </Panel>
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PeriodLine {...summary} />
        <DownloadFiles period={summary.period} fileLanguage={fileLanguage} />
      </div>
      <PeerNumbers peer={peer} tiles={peerTiles} />
      {iskur ? <IskurNumbers iskur={iskur} tiles={iskurTiles} /> : null}
      {iskurAccess === IskurSummaryAccess.NotAvailableToYou ? (
        <p className="text-[12.5px] text-[#676e78]">{t("iskurNotYours")}</p>
      ) : null}
      <HowCounted iskur={iskur !== null} />
    </div>
  );
}
