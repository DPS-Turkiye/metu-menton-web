"use client";

import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { useCoordinatorPrograms } from "@/hooks/use-coordinator-programs";
import type { SummaryExportFormat } from "@/interfaces/program-report";
import { ToastTone } from "@/interfaces/toast";
import {
  downloadDetailList,
  downloadManagementSummary,
  getManagementSummary,
} from "@/lib/client/program-report";
import { isLocale, Locale } from "@/lib/i18n";
import {
  iskurTiles,
  peerTiles,
  runningSummaryPrograms,
  semesterRange,
  summaryMonthRange,
  summaryMonths,
} from "@/lib/management-summary";
import { toTurkishDate } from "@/lib/turkey-time";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import type { SummaryProgramDates } from "@/types/management-summary";

/**
 * Yönetim özeti for one of the program's months, the latest to start with, or for its whole semester (a null month).
 */
export function useManagementSummary(
  program: SummaryProgramDates & { id: string },
) {
  const [months] = useState(() =>
    summaryMonths(program, toTurkishDate(new Date())),
  );
  const [month, setMonth] = useState<string | null>(months[0] ?? null);
  const semester = semesterRange(program);
  const range = month ? summaryMonthRange(month) : semester;
  const query = useQuery({
    queryKey: ["management-summary", program.id, range],
    queryFn: range ? () => getManagementSummary(program.id, range) : skipToken,
  });
  const summary = query.data;
  return {
    months,
    month,
    /** Shows a month; an empty value shows the whole semester. */
    choose: (value: string) => setMonth(value || null),
    hasSemester: semester !== null,
    query,
    summary,
    peerTiles: summary ? peerTiles(summary) : [],
    iskurTiles: summary ? iskurTiles(summary) : [],
  };
}

/** The files' language: the page's until the reader picks the other one. */
export function useSummaryFileLanguage() {
  const pageLocale = useLocale();
  const [language, setLanguage] = useState(
    isLocale(pageLocale) ? pageLocale : Locale.Tr,
  );
  return {
    language,
    chooseLanguage: (value: string) => {
      if (isLocale(value)) setLanguage(value);
    },
  };
}

/** The shown days as a summary file or as the detail list with names. */
export function useManagementSummaryExport(
  programId: string,
  range: { from: string; to: string },
  language: Locale,
) {
  const t = useTranslations("programReport.summary.download");
  const { showToast } = useToast();
  const download = useMutation({
    mutationFn: (fetchFile: () => Promise<void>) => fetchFile(),
    onError: (error: Error) => {
      showToast({
        message: errorMessage(error, t("failed")),
        tone: ToastTone.Error,
      });
    },
  });
  return {
    isPreparing: download.isPending,
    exportSummary: (format: SummaryExportFormat) =>
      download.mutate(() =>
        downloadManagementSummary(programId, range, { language, format }),
      ),
    exportDetailList: () =>
      download.mutate(() => downloadDetailList(programId, range, language)),
  };
}

/** The caller's running programs with a summary, for the coordinator home's button. */
export function useCoordinatorSummaryPrograms(enabled: boolean) {
  const programs = useCoordinatorPrograms({ enabled }).data ?? [];
  return runningSummaryPrograms(programs, toTurkishDate(new Date()));
}
