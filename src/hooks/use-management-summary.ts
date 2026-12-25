"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useCoordinatorPrograms } from "@/hooks/use-coordinator-programs";
import { getManagementSummary } from "@/lib/client/program-report";
import {
  iskurTiles,
  peerTiles,
  runningSummaryPrograms,
  semesterRange,
  summaryMonthRange,
  summaryMonths,
} from "@/lib/management-summary";
import { toTurkishDate } from "@/lib/turkey-time";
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

/** The caller's running programs with a summary, for the coordinator home's button. */
export function useCoordinatorSummaryPrograms(enabled: boolean) {
  const programs = useCoordinatorPrograms({ enabled }).data ?? [];
  return runningSummaryPrograms(programs, toTurkishDate(new Date()));
}
