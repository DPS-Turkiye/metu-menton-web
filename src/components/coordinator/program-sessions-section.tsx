"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { EmptyNote, Panel, QueryNotice } from "@/components/admin/admin-ui";
import { useProgramSessions } from "@/hooks/use-program-report";
import {
  SessionsExportFormat,
  type ProgramCancelledSessions,
  type ProgramSessionsRow,
} from "@/interfaces/program-report";
import { isRecordedLateCancel } from "@/lib/peer-mentoring";
import { formatDateTime } from "@/lib/utils";

const linkClass =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#22262b] aria-disabled:pointer-events-none aria-disabled:text-[#aeb4bc] disabled:pointer-events-none disabled:text-[#aeb4bc]";
const inputClass =
  "h-9 rounded-xl border border-[#e4e7ea] bg-white px-3 text-[13px] text-[#22262b] outline-none focus:border-[#26a4ff]";

function SessionsTable({
  title,
  rows,
}: {
  title: string;
  rows: ProgramSessionsRow[];
}) {
  const t = useTranslations("programReport.sessions");
  const hours = new Intl.NumberFormat(useLocale(), {
    maximumFractionDigits: 2,
  });
  return (
    <Panel>
      <h3 className="border-b border-[#e9ecef] px-5 py-3 text-[14px] font-semibold text-[#22262b]">
        {title}
      </h3>
      {rows.length === 0 ? (
        <EmptyNote>{t("empty")}</EmptyNote>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13px]">
            <thead className="text-[12px] text-[#858c96]">
              <tr>
                <th className="px-5 py-2 font-medium">{t("name")}</th>
                <th className="px-5 py-2 font-medium">{t("email")}</th>
                <th className="px-5 py-2 text-right font-medium">
                  {t("sessions")}
                </th>
                <th className="px-5 py-2 text-right font-medium">
                  {t("hours")}
                </th>
                <th className="px-5 py-2 text-right font-medium">
                  {t("days")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[#f1f3f5]">
                  <td className="px-5 py-2.5 text-[#22262b]">{row.name}</td>
                  <td className="px-5 py-2.5 text-[#676e78]">{row.email}</td>
                  <td className="px-5 py-2.5 text-right">{row.sessions}</td>
                  <td className="px-5 py-2.5 text-right">
                    {hours.format(row.minutes / 60)}
                  </td>
                  <td className="px-5 py-2.5 text-right">{row.days}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

// TEST UI: placeholder until the design team's screen; replace when it arrives.
function CancelledSessionsTable({
  data,
  lateCount,
}: {
  data: ProgramCancelledSessions;
  lateCount: number;
}) {
  const t = useTranslations("programReport.cancelled");
  const locale = useLocale();
  const titleId = useId();
  const unknown = <span className="text-[#aeb4bc]">{t("unknown")}</span>;
  return (
    <Panel>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e9ecef] px-5 py-3">
        <h3 id={titleId} className="text-[14px] font-semibold text-[#22262b]">
          {t("title")}
        </h3>
        <p className="text-[12.5px] text-[#676e78]">
          {t("summary", { count: data.sessions.length, late: lateCount })}
        </p>
      </div>
      <p className="px-5 pt-3 text-[12.5px] text-[#676e78]">{t("hint")}</p>
      {data.sessions.length === 0 ? (
        <EmptyNote>{t("empty")}</EmptyNote>
      ) : (
        <div className="overflow-x-auto">
          <table
            aria-labelledby={titleId}
            className="w-full min-w-[880px] text-left text-[13px]"
          >
            <thead className="text-[12px] text-[#858c96]">
              <tr>
                <th className="px-5 py-2 font-medium">{t("session")}</th>
                <th className="px-5 py-2 font-medium">{t("mentor")}</th>
                <th className="px-5 py-2 font-medium">{t("mentee")}</th>
                <th className="px-5 py-2 font-medium">{t("cancelledBy")}</th>
                <th className="px-5 py-2 font-medium">{t("cancelledAt")}</th>
                <th className="px-5 py-2 font-medium">{t("reason")}</th>
                <th className="px-5 py-2 font-medium">{t("note")}</th>
              </tr>
            </thead>
            <tbody>
              {data.sessions.map((session) => (
                <tr
                  key={session.meetingId}
                  className="border-t border-[#f1f3f5] align-top"
                >
                  <td className="px-5 py-2.5 whitespace-nowrap text-[#22262b]">
                    {formatDateTime(session.scheduledAt, locale)}
                  </td>
                  <td className="px-5 py-2.5">
                    {session.mentorName ?? unknown}
                  </td>
                  <td className="px-5 py-2.5">
                    {session.menteeName ?? unknown}
                  </td>
                  <td className="px-5 py-2.5">
                    {session.cancelledByName ?? unknown}
                  </td>
                  <td className="px-5 py-2.5 whitespace-nowrap">
                    {session.cancelledAt
                      ? formatDateTime(session.cancelledAt, locale)
                      : unknown}
                    {isRecordedLateCancel(session) ? (
                      <span className="ml-2 inline-flex rounded-full bg-[#fff4e5] px-2 py-0.5 text-[11.5px] font-medium text-[#a35c00]">
                        {t("late")}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-2.5">
                    {session.category
                      ? t(`categories.${session.category}`)
                      : unknown}
                  </td>
                  <td className="max-w-[280px] px-5 py-2.5 break-words whitespace-pre-line text-[#676e78]">
                    {session.note ?? ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/** Sessions and hours per mentor and per mentee, with the file İŞKUR asks for, and the sessions called off. */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function ProgramSessionsSection({ programId }: { programId: string }) {
  const t = useTranslations("programReport.sessions");
  const sessions = useProgramSessions(programId);
  const data = sessions.query.data;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-semibold text-[#22262b]">
            {t("title")}
          </h2>
          <p className="mt-1 max-w-[560px] text-[12.5px] text-[#676e78]">
            {t("hint")}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-[12px] text-[#676e78]">
            {t("from")}
            <input
              type="date"
              value={sessions.from}
              onChange={(event) => sessions.setFrom(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-[#676e78]">
            {t("to")}
            <input
              type="date"
              value={sessions.to}
              onChange={(event) => sessions.setTo(event.target.value)}
              className={inputClass}
            />
          </label>
          <button
            type="button"
            disabled={!sessions.canExport}
            onClick={() => sessions.exportFile(SessionsExportFormat.Xlsx)}
            className={linkClass}
          >
            {t("downloadXlsx")}
          </button>
          <button
            type="button"
            disabled={!sessions.canExport}
            onClick={() => sessions.exportFile(SessionsExportFormat.Csv)}
            className={linkClass}
          >
            {t("downloadCsv")}
          </button>
        </div>
      </div>

      {!sessions.valid ? (
        <p role="alert" className="text-sm text-[#d9464b]">
          {t("rangeInvalid")}
        </p>
      ) : data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <SessionsTable title={t("mentors")} rows={data.mentors} />
          <SessionsTable title={t("students")} rows={data.students} />
        </div>
      ) : (
        <QueryNotice
          isLoading={sessions.query.isLoading}
          error={sessions.query.error}
        />
      )}

      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      {sessions.valid ? (
        sessions.cancelled.data ? (
          <CancelledSessionsTable
            data={sessions.cancelled.data}
            lateCount={sessions.lateCancelCount}
          />
        ) : (
          <QueryNotice
            isLoading={sessions.cancelled.isLoading}
            error={sessions.cancelled.error}
          />
        )
      ) : null}
    </section>
  );
}
