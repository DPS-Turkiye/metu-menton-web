"use client";

import { useQuery } from "@tanstack/react-query";

import { getIskurWeekSummary } from "@/lib/client/iskur-weeks";
import {
  ISKUR_WEEK_SUMMARY_KEY,
  iskurWeekTrackingHref,
} from "@/lib/iskur-week-tracking";
import { iskurFallbackQueueHref } from "@/lib/iskur-weeks";

export const iskurWeekSummaryQueryKey = (programId: string | null) =>
  [ISKUR_WEEK_SUMMARY_KEY, programId ?? "all"] as const;

/**
 * The coordinator home's İŞKUR box: per program, last week's unsent logs and the sent weeks waiting too long. Off
 * where İŞKUR does not run (the Teknokent edition has no such endpoint).
 */
export function useIskurWeekSummary(
  programId: string | null,
  enabled: boolean,
) {
  const query = useQuery({
    queryKey: iskurWeekSummaryQueryKey(programId),
    queryFn: () => getIskurWeekSummary(programId),
    enabled,
  });
  return {
    lines: (query.data ?? []).map((line) => ({
      ...line,
      trackingHref: iskurWeekTrackingHref(line.programId),
      queueHref: iskurFallbackQueueHref(line.programId),
    })),
    failed: query.isError,
  };
}
