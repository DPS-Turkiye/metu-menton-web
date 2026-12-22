// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { QueryNotice, StatusChip } from "@/components/admin/admin-ui";
import { useCoordinatorWarnings } from "@/hooks/use-coordinator-warnings";
import {
  CoordinatorWarningKind,
  type CoordinatorWarning,
} from "@/interfaces/coordinator-warning";
import { minutesAsHours } from "@/lib/coordinator-warnings";

/**
 * The coordinator home's "Yardıma ihtiyacı olanlar" (21 Dec): students gone quiet, students missing sessions, İŞKUR
 * interns behind on team hours and leaders leaving members' messages unanswered, one folding group per kind, each line
 * with a message to its person and "handled".
 */
export function CoordinatorWarningsBox({
  programId,
  enabled,
}: {
  programId: string | null;
  enabled: boolean;
}) {
  const t = useTranslations("coordinatorWarnings");
  const warnings = useCoordinatorWarnings(programId, enabled);
  if (warnings.error) {
    return (
      <section className="rounded-2xl border border-[#e9ecef] bg-white px-5 py-4">
        <QueryNotice isLoading={false} error={warnings.error} />
      </section>
    );
  }
  if (warnings.groups.length === 0) return null;
  return (
    <section
      aria-labelledby="coordinator-warnings"
      className="rounded-2xl border border-[#e9ecef] bg-white px-5 py-4"
    >
      <h2
        id="coordinator-warnings"
        className="text-[16px] font-semibold text-[#1d3a5f]"
      >
        {t("title")}
      </h2>
      <div className="mt-2 divide-y divide-[#f1f3f5]">
        {warnings.groups.map((group) => (
          <details key={group.kind} className="group py-1">
            <summary className="flex cursor-pointer list-none items-center gap-3 py-2">
              <span className="min-w-0 flex-1 text-[14px] font-medium text-[#1d3a5f]">
                {t(`kind.${group.kind}`)}
              </span>
              <StatusChip tone="amber">
                {t("count", { count: group.warnings.length })}
              </StatusChip>
              <span
                aria-hidden="true"
                className="text-[12px] text-[#858c96] transition-transform group-open:rotate-180"
              >
                ▾
              </span>
            </summary>
            <ul className="mb-2 space-y-1">
              {group.warnings.map((warning) => {
                const key = warnings.keyOf(warning);
                return (
                  <li
                    key={key}
                    className="flex flex-wrap items-center gap-3 rounded-xl border-b border-[#f0f2f4] px-3 py-2.5 last:border-0"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-[#22262b]">
                        {warning.person.fullName}
                      </span>
                      <span className="block text-[12px] text-[#858c96]">
                        {warnings.namePrograms
                          ? t("inProgram", { program: warning.programName })
                          : null}
                        <WarningDetail warning={warning} />
                      </span>
                    </span>
                    <Link
                      href={warnings.messageHref(warning)}
                      aria-label={t("messageLabel", {
                        name: warning.person.fullName,
                      })}
                      className="rounded-full bg-[#22262b] px-3 py-1.5 text-[12px] font-medium text-white"
                    >
                      {t("message")}
                    </Link>
                    <button
                      type="button"
                      onClick={() => warnings.markHandled(warning)}
                      disabled={warnings.handlingKey === key}
                      aria-label={t("handleLabel", {
                        name: warning.person.fullName,
                      })}
                      className="rounded-full border border-[#e9ecef] px-3 py-1.5 text-[12px] font-medium text-[#22262b] disabled:opacity-50"
                    >
                      {t("handle")}
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>
      <p className="mt-1 text-[12px] text-[#858c96]">{t("handleNote")}</p>
    </section>
  );
}

function WarningDetail({ warning }: { warning: CoordinatorWarning }) {
  const t = useTranslations("coordinatorWarnings.detail");
  switch (warning.kind) {
    case CoordinatorWarningKind.InactiveStudent:
      return t("inactive", { days: warning.days });
    case CoordinatorWarningKind.NoShow:
      return t("noShow", {
        count: warning.count,
        days: warning.days,
        mentor: warning.relatedName ?? "",
      });
    case CoordinatorWarningKind.IskurHoursBehind:
      return t("hours", {
        logged: minutesAsHours(warning.loggedMinutes),
        target: minutesAsHours(warning.targetMinutes),
        percent: warning.threshold,
      });
    case CoordinatorWarningKind.UnansweredMessage:
      return t("unanswered", {
        team: warning.teamName ?? "",
        asker: warning.relatedName ?? "",
        count: warning.count,
        days: warning.days,
      });
  }
}
