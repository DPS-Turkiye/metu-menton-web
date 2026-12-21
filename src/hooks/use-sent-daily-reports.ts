"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { peerSentDailyReportsQueryKey } from "@/hooks/peer-report-queries";
import { useReportDayLabel } from "@/hooks/use-report-format";
import { getPeerSentDailyReports } from "@/lib/client/peer-reports";
import { peerReportBadge, reportDayHref } from "@/lib/peer-reports";
import { shownSentDays } from "@/lib/peer-sent-daily-reports";
import { formatReportTime } from "@/lib/peer-weekly-report";

/** "Geçmiş raporlar": the mentor's sent days, each a link to that day, with the open day marked. */
export function useSentDailyReports(openDay: string) {
  const t = useTranslations("iaIskurReports");
  const locale = useLocale();
  const dayLabel = useReportDayLabel();
  const [expanded, setExpanded] = useState(false);
  const query = useQuery({
    queryKey: peerSentDailyReportsQueryKey(),
    queryFn: getPeerSentDailyReports,
  });
  const all = query.data ?? [];

  const rows = shownSentDays(all, expanded, openDay).map((report) => ({
    date: report.date,
    label: dayLabel(report.date),
    sentText:
      t("daily.sentNote", {
        time: formatReportTime(report.submittedAt, locale),
      }) + (report.late ? `${t("daily.separator")}${t("daily.sentLate")}` : ""),
    badge: peerReportBadge(report.status),
    href: reportDayHref(report.date),
    isOpen: report.date === openDay,
  }));

  return {
    isLoading: query.isLoading,
    failed: query.isError,
    isEmpty: query.isSuccess && all.length === 0,
    rows,
    /** "Tümünü göster (n)" while some are hidden. */
    showAllLabel:
      rows.length < all.length
        ? t("daily.historyShowAll", { count: all.length })
        : null,
    showAll: () => setExpanded(true),
  };
}
