"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { iskurOnboardingQueryKey } from "@/hooks/use-iskur-onboarding";
import type { Weekday } from "@/interfaces/mentor";
import { ToastTone } from "@/interfaces/toast";
import {
  askIskurDayCount,
  changeIskurSchedule,
  getIskurOnboarding,
} from "@/lib/client/iskur-onboarding";
import {
  canAddRange,
  dayMinutes,
  hasOverlap,
  scheduledDays,
  scheduleMatches,
  scheduleMinutes,
  targetMinutes,
  unscheduledDays,
  withDay,
  withEmptyRange,
  withoutDay,
  withoutRange,
  withRangeChange,
} from "@/lib/iskur-onboarding";
import { ISKUR_WEEKLY_DAYS } from "@/lib/iskur-workspace";
import { withKeys, withoutKeys } from "@/lib/keyed-list";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import type { IskurRangeRow } from "@/types/iskur-onboarding";

/**
 * A placed intern's work hours ("Görev saatlerim"): they spread the same weekly total over other days or times when
 * their İŞKUR hours move, and the coordinators are told. The number of days a week is only asked for.
 */
export function useIskurHours() {
  const t = useTranslations("iskurHours");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: iskurOnboardingQueryKey,
    queryFn: getIskurOnboarding,
    retry: false,
  });
  const onboarding = query.data ?? null;
  // Keyed once per server answer, so the rows keep their keys (and inputs their focus) across renders.
  const base = useMemo(
    () => (onboarding ? withKeys(onboarding.form.schedule) : null),
    [onboarding],
  );
  const [edits, setEdits] = useState<IskurRangeRow[] | null>(null);
  const [wantedDays, setWantedDays] = useState<number | null>(null);
  const rows = edits ?? base ?? [];
  const placedDays = onboarding?.context.placedWeeklyDays ?? null;

  // From the latest edits, so two changes in one event both land.
  const edit = (update: (current: IskurRangeRow[]) => IskurRangeRow[]) =>
    setEdits((current) => {
      const from = current ?? base;
      return from ? update(from) : current;
    });

  const failed = (fallback: string) => (failure: Error) =>
    showToast({
      message: errorMessage(failure, fallback),
      tone: ToastTone.Error,
    });

  const save = useMutation({
    mutationFn: (next: IskurRangeRow[]) =>
      changeIskurSchedule(withoutKeys(next)),
    onSuccess: (next, sent) => {
      queryClient.setQueryData(iskurOnboardingQueryKey, next);
      // An edit made while the save was on its way stays on screen, still to be saved.
      setEdits((current) => (current === sent ? null : current));
      showToast({ message: t("saved"), tone: ToastTone.Success });
    },
    onError: failed(t("saveFailed")),
  });
  const ask = useMutation({
    mutationFn: (days: number) => askIskurDayCount(days),
    onSuccess: () => {
      setWantedDays(null);
      showToast({ message: t("dayCount.sent"), tone: ToastTone.Success });
    },
    onError: failed(t("dayCount.failed")),
  });

  const matches = scheduleMatches(placedDays, rows);
  const changed = edits !== null;

  return {
    isLoading: query.isLoading,
    // A failed background refetch keeps the hours on screen; only a load that never got them shows the error.
    loadError: onboarding ? null : query.error,
    retry: () => void query.refetch(),
    /**
     * Placed in a team with a submitted form. Before that the hours change through the placement form, which stays
     * editable while it is unsent, even for an intern a coordinator placed first.
     */
    placed: placedDays !== null && onboarding?.context.editable === false,
    placedDays,

    scheduledDays: scheduledDays(rows),
    unscheduledDays: unscheduledDays(rows),
    rowsOf: (day: Weekday) => rows.filter((row) => row.day === day),
    canAddRange: (day: Weekday) => canAddRange(rows, day),
    dayMinutes: (day: Weekday) => dayMinutes(rows, day),
    addDay: (day: Weekday) => edit((current) => withDay(current, day)),
    removeDay: (day: Weekday) => edit((current) => withoutDay(current, day)),
    addRange: (day: Weekday) => edit((current) => withEmptyRange(current, day)),
    updateRange: (key: string, patch: { start?: string; end?: string }) =>
      edit((current) => withRangeChange(current, key, patch)),
    removeRange: (key: string) => edit((current) => withoutRange(current, key)),

    totalMinutes: scheduleMinutes(rows),
    targetMinutes: targetMinutes(placedDays),
    matches,
    overlaps: hasOverlap(rows),
    changed,
    saving: save.isPending,
    canSave: changed && matches && !save.isPending,
    save: () => {
      if (!edits || !matches || save.isPending) return;
      save.mutate(edits);
    },
    reset: () => setEdits(null),

    dayOptions: ISKUR_WEEKLY_DAYS.filter((days) => days !== placedDays),
    wantedDays,
    setWantedDays,
    asking: ask.isPending,
    askDayCount: () => {
      if (wantedDays === null || ask.isPending) return;
      ask.mutate(wantedDays);
    },
  };
}
