"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { EmptyNote, Panel, QueryNotice } from "@/components/admin/admin-ui";
import { useProgramPeerSessions } from "@/hooks/use-program-peer-sessions";
import {
  PeerSessionState,
  SessionsExportFormat,
} from "@/interfaces/program-report";
import { isEnumValue } from "@/lib/enum";
import { formatDateTime } from "@/lib/utils";

const buttonClass =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#22262b] disabled:pointer-events-none disabled:text-[#aeb4bc]";
const inputClass =
  "h-9 rounded-xl border border-[#e4e7ea] bg-white px-3 text-[13px] text-[#22262b] outline-none focus:border-[#26a4ff]";
const labelClass = "flex flex-col gap-1 text-[12px] text-[#676e78]";

const STATE_CHIP: Record<PeerSessionState, string> = {
  [PeerSessionState.Planned]: "bg-[#eaf5ff] text-[#1b6fb3]",
  [PeerSessionState.Held]: "bg-[#e8f7ee] text-[#1f7a45]",
  [PeerSessionState.NoShow]: "bg-[#fdecec] text-[#b4282e]",
  [PeerSessionState.Unmarked]: "bg-[#fff4e5] text-[#a35c00]",
  [PeerSessionState.Cancelled]: "bg-[#f1f3f5] text-[#676e78]",
};

const STATES = Object.values(PeerSessionState);

/** Görüşmeler: every peer session of the program, one row each, with filters and the file. */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function ProgramPeerSessionsSection({
  programId,
}: {
  programId: string;
}) {
  const t = useTranslations("programReport.peerSessions");
  const tTopic = useTranslations("peerTopics");
  const locale = useLocale();
  const titleId = useId();
  const list = useProgramPeerSessions(programId);
  const rating = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const none = <span className="text-[#aeb4bc]">—</span>;

  return (
    <section className="space-y-4">
      <div>
        <h2 id={titleId} className="text-[20px] font-semibold text-[#22262b]">
          {t("title")}
        </h2>
        <p className="mt-1 max-w-[560px] text-[12.5px] text-[#676e78]">
          {t("hint")}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className={labelClass}>
          {t("from")}
          <input
            type="date"
            value={list.filter.from}
            onChange={(event) => list.update({ from: event.target.value })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {t("to")}
          <input
            type="date"
            value={list.filter.to}
            onChange={(event) => list.update({ to: event.target.value })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {t("mentor")}
          <select
            value={list.filter.mentorId}
            onChange={(event) => list.update({ mentorId: event.target.value })}
            className={inputClass}
          >
            <option value="">{t("everyone")}</option>
            {list.mentors.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {t("mentee")}
          <select
            value={list.filter.menteeId}
            onChange={(event) => list.update({ menteeId: event.target.value })}
            className={inputClass}
          >
            <option value="">{t("everyone")}</option>
            {list.mentees.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {t("state")}
          <select
            value={list.filter.state ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              list.update({
                state: isEnumValue(PeerSessionState, value) ? value : null,
              });
            }}
            className={inputClass}
          >
            <option value="">{t("allStates")}</option>
            {STATES.map((state) => (
              <option key={state} value={state}>
                {t(`states.${state}`)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={!list.canExport}
          onClick={() => list.exportFile(SessionsExportFormat.Xlsx)}
          aria-label={t("downloadXlsxLabel")}
          className={buttonClass}
        >
          {t("downloadXlsx")}
        </button>
        <button
          type="button"
          disabled={!list.canExport}
          onClick={() => list.exportFile(SessionsExportFormat.Csv)}
          aria-label={t("downloadCsvLabel")}
          className={buttonClass}
        >
          {t("downloadCsv")}
        </button>
      </div>

      {list.rangeProblem ? (
        <p role="alert" className="text-sm text-[#d9464b]">
          {t(`rangeProblems.${list.rangeProblem}`)}
        </p>
      ) : !list.query.data ? (
        <QueryNotice
          isLoading={list.query.isLoading}
          error={list.query.error}
        />
      ) : (
        <Panel>
          {list.updating ? (
            <p role="status" className="px-5 pt-3 text-[12px] text-[#858c96]">
              {t("updating")}
            </p>
          ) : null}
          {list.rows.length === 0 ? (
            <EmptyNote>{t("empty")}</EmptyNote>
          ) : (
            <div className="overflow-x-auto">
              <table
                aria-labelledby={titleId}
                aria-busy={list.updating}
                className="w-full min-w-[880px] text-left text-[13px]"
              >
                <thead className="text-[12px] text-[#858c96]">
                  <tr>
                    <th className="px-5 py-2 font-medium">{t("when")}</th>
                    <th className="px-5 py-2 font-medium">{t("mentor")}</th>
                    <th className="px-5 py-2 font-medium">{t("mentee")}</th>
                    <th className="px-5 py-2 font-medium">{t("category")}</th>
                    <th className="px-5 py-2 font-medium">{t("format")}</th>
                    <th className="px-5 py-2 text-right font-medium">
                      {t("duration")}
                    </th>
                    <th className="px-5 py-2 font-medium">{t("state")}</th>
                    <th className="px-5 py-2 text-right font-medium">
                      {t("rating")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((row) => (
                    <tr
                      key={row.meetingId}
                      className="border-t border-[#f1f3f5]"
                    >
                      <td className="px-5 py-2.5 whitespace-nowrap text-[#22262b]">
                        {formatDateTime(row.scheduledAt, locale)}
                      </td>
                      <td className="px-5 py-2.5">
                        {row.mentor?.name ?? t("unknown")}
                      </td>
                      <td className="px-5 py-2.5">{row.mentee.name}</td>
                      <td className="px-5 py-2.5">
                        {row.category ? tTopic(row.category) : none}
                      </td>
                      <td className="px-5 py-2.5">
                        {row.format ? t(`formats.${row.format}`) : none}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {t("minutes", { count: row.durationMinutes })}
                      </td>
                      <td className="px-5 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-medium ${STATE_CHIP[row.state]}`}
                        >
                          {t(`states.${row.state}`)}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {row.rating === null ? none : rating.format(row.rating)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 border-t border-[#e9ecef] px-5 py-3 text-[12.5px] text-[#676e78]">
            <span>{t("total", { count: list.total })}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!list.hasPrevious}
                onClick={list.previous}
                className={buttonClass}
              >
                {t("previous")}
              </button>
              <span>
                {t("page", {
                  page: list.page + 1,
                  pages: Math.max(list.totalPages, 1),
                })}
              </span>
              <button
                type="button"
                disabled={!list.hasNext}
                onClick={list.next}
                className={buttonClass}
              >
                {t("next")}
              </button>
            </div>
          </div>
        </Panel>
      )}
    </section>
  );
}
