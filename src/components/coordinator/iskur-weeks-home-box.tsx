// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { useIskurWeekSummary } from "@/hooks/use-iskur-week-summary";

/**
 * The coordinator home's İŞKUR box (18 Dec): per program, how many interns have not sent last week's log and how
 * many sent weeks wait for their reviewer too long, with the way to the İŞKUR tab's table and to the queue of the
 * weeks the coordinators decide.
 */
export function IskurWeeksHomeBox({
  programId,
  enabled,
}: {
  programId: string | null;
  enabled: boolean;
}) {
  const t = useTranslations("iskurWeekTracking.home");
  const summary = useIskurWeekSummary(programId, enabled);
  if (summary.lines.length === 0) return null;
  return (
    <section
      aria-labelledby="iskur-weeks-home"
      className="rounded-2xl border border-[#e9ecef] bg-white px-5 py-4"
    >
      <h2
        id="iskur-weeks-home"
        className="text-[16px] font-semibold text-[#1d3a5f]"
      >
        {t("title")}
      </h2>
      <ul className="mt-2 divide-y divide-[#f1f3f5]">
        {summary.lines.map((line) => (
          <li
            key={line.programId}
            className="flex flex-wrap items-center justify-between gap-3 py-2"
          >
            <div>
              {summary.lines.length > 1 ? (
                <p className="text-[12.5px] text-[#676e78]">
                  {line.programName}
                </p>
              ) : null}
              <p className="text-[14px] text-[#22262b]">
                {t("counts", {
                  notSent: line.notSentLastWeek,
                  waiting: line.waitingLong,
                  days: line.waitDays,
                })}
              </p>
            </div>
            <div className="flex gap-3 text-[13px] font-medium">
              <Link
                href={line.trackingHref}
                className="text-[#26a4ff] hover:underline"
              >
                {t("openTable")}
              </Link>
              <Link
                href={line.queueHref}
                className="text-[#26a4ff] hover:underline"
              >
                {t("openQueue")}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
