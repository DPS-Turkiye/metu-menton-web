"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { getIskurWeekTracking } from "@/lib/client/iskur-weeks";
import {
  filterTrackingRows,
  ISKUR_WEEK_TRACKING_ANCHOR,
  ISKUR_WEEK_TRACKING_KEY,
  NO_TRACKING_FILTER,
  type IskurWeekTrackingFilter,
} from "@/lib/iskur-week-tracking";
import {
  iskurFallbackQueueHref,
  iskurFallbackWeekHref,
} from "@/lib/iskur-weeks";

const iskurWeekTrackingQueryKey = (programId: string) =>
  [ISKUR_WEEK_TRACKING_KEY, programId] as const;

/** The İŞKUR tab's weekly-log table, its filters, and where each sent week opens (read-only or to decide). */
export function useIskurWeekTracking(programId: string) {
  const [filter, setFilter] =
    useState<IskurWeekTrackingFilter>(NO_TRACKING_FILTER);
  const query = useQuery({
    queryKey: iskurWeekTrackingQueryKey(programId),
    queryFn: () => getIskurWeekTracking(programId),
  });
  // The home box links here with the table's anchor, which mounts only after the İŞKUR tab has loaded.
  useEffect(() => {
    if (window.location.hash !== `#${ISKUR_WEEK_TRACKING_ANCHOR}`) return;
    document
      .getElementById(ISKUR_WEEK_TRACKING_ANCHOR)
      ?.scrollIntoView({ block: "start" });
  }, []);
  const tracking = query.data ?? null;
  const waitDays = tracking?.waitDays ?? 0;
  const teamNames = new Map(
    tracking?.teams.map((team) => [team.id, team.name]) ?? [],
  );
  return {
    tracking,
    rows: tracking ? filterTrackingRows(tracking.rows, filter, waitDays) : [],
    loading: query.isPending,
    failed: query.isError,
    filter,
    filtered:
      filter.teamId !== null || filter.leaderId !== null || filter.problemsOnly,
    setTeam: (teamId: string | null) =>
      setFilter((current) => ({ ...current, teamId })),
    setLeader: (leaderId: string | null) =>
      setFilter((current) => ({ ...current, leaderId })),
    setProblemsOnly: (problemsOnly: boolean) =>
      setFilter((current) => ({ ...current, problemsOnly })),
    clearFilter: () => setFilter(NO_TRACKING_FILTER),
    teamName: (teamId: string) => teamNames.get(teamId) ?? "",
    weekHref: (weekId: string) => iskurFallbackWeekHref(programId, weekId),
    queueHref: iskurFallbackQueueHref(programId),
  };
}

export type IskurWeekTrackingView = ReturnType<typeof useIskurWeekTracking>;
