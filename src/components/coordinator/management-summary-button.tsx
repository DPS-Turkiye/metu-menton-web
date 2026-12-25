// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { ChartNoAxesColumn, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

const buttonClass =
  "inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-[#e9ecef] bg-white px-4 text-[13.5px] font-medium text-[#22262b]";

/** Opens a running program's Yönetim özeti, the first thing on its report; with several, the person picks one. */
export function ManagementSummaryButton({
  programs,
  listHref,
}: {
  programs: readonly { id: string; name: string }[];
  /** The program list of the caller's own workspace. */
  listHref: string;
}) {
  const t = useTranslations("programReport.summary.home");
  const hrefOf = (id: string) => `${listHref}/${encodeURIComponent(id)}/report`;
  const [first, ...others] = programs;
  if (!first) return null;
  if (others.length === 0) {
    return (
      <div className="flex justify-end">
        <Link href={hrefOf(first.id)} className={buttonClass}>
          <ChartNoAxesColumn aria-hidden className="size-4" />
          {t("label")}
        </Link>
      </div>
    );
  }
  return (
    <details className="group relative ml-auto w-fit">
      <summary className={buttonClass}>
        <ChartNoAxesColumn aria-hidden className="size-4" />
        {t("label")}
        <ChevronDown
          aria-hidden
          className="size-4 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#e9ecef] bg-white p-2 shadow-lg">
        <p className="px-3 py-1.5 text-[12px] text-[#676e78]">{t("choose")}</p>
        <ul>
          {programs.map((program) => (
            <li key={program.id}>
              <Link
                href={hrefOf(program.id)}
                className="block rounded-xl px-3 py-2 text-[13.5px] text-[#22262b] hover:bg-[#f4f5f7]"
              >
                {program.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
