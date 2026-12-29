"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { EmptyNote, Panel, QueryNotice } from "@/components/admin/admin-ui";
import { ListPagination } from "@/components/common/list-pagination";
import { ProgramPeerSessionDialog } from "@/components/coordinator/program-peer-session-dialog";
import { useProgramPeerSessions } from "@/hooks/use-program-peer-sessions";
import {
  PeerSessionState,
  SessionsExportFormat,
  type ProgramPeerSessionRow,
} from "@/interfaces/program-report";
import { isEnumValue } from "@/lib/enum";
import { PEER_SESSION_STATE_CHIP } from "@/lib/program-peer-sessions";
import { formatDateTime, hasTextSelection } from "@/lib/utils";

const buttonClass =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#22262b] disabled:pointer-events-none disabled:text-[#aeb4bc]";
const inputClass =
  "h-9 rounded-xl border border-[#e4e7ea] bg-white px-3 text-[13px] text-[#22262b] outline-none focus:border-[#26a4ff]";
const labelClass = "flex flex-col gap-1 text-[12px] text-[#676e78]";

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
  const tDetail = useTranslations("programReport.peerSessions.detail");
  const [opened, setOpened] = useState<ProgramPeerSessionRow | null>(null);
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
        {list.semesters.length > 0 ? (
          <label className={labelClass}>
            {t("semester")}
            <select
              value={list.semesterId}
              onChange={(event) => list.chooseSemester(event.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                {t("chosenDays")}
              </option>
              {list.semesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  {semester.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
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
                    // The date is the row's button for the keyboard; a click anywhere on the row opens it too,
                    // unless it ends a text selection (copying a name).
                    <tr
                      key={row.meetingId}
                      onClick={() => {
                        if (!hasTextSelection()) setOpened(row);
                      }}
                      className="cursor-pointer border-t border-[#f1f3f5] hover:bg-[#f8f9fa]"
                    >
                      <td className="px-5 py-2.5 whitespace-nowrap text-[#22262b]">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setOpened(row);
                          }}
                          aria-label={tDetail("open", {
                            when: formatDateTime(row.scheduledAt, locale),
                            mentee: row.mentee.name,
                          })}
                          className="font-medium text-[#1b7fd1] hover:underline"
                        >
                          {formatDateTime(row.scheduledAt, locale)}
                        </button>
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
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-medium ${PEER_SESSION_STATE_CHIP[row.state]}`}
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
          <div className="border-t border-[#e9ecef] px-5 py-3 text-[12.5px] text-[#676e78]">
            <span>{t("total", { count: list.total })}</span>
            <ListPagination
              page={list.pageNumber}
              totalPages={list.totalPages}
              onPageChange={list.goToPage}
              label={t("pages")}
            />
          </div>
        </Panel>
      )}
      {opened ? (
        <ProgramPeerSessionDialog
          programId={programId}
          row={opened}
          search={list.search}
          onClose={() => setOpened(null)}
        />
      ) : null}
    </section>
  );
}
