"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import {
  IskurReportFrequency,
  IskurWeekStatus,
  type IskurLeaderWeek,
  type IskurWeekDecision,
} from "@/interfaces/iskur-weeks";
import { ToastTone } from "@/interfaces/toast";
import { ClientApiError } from "@/lib/client/api";
import {
  decideIskurFallbackDays,
  decideIskurFallbackWeek,
  decideIskurLeaderDays,
  decideIskurLeaderWeek,
  getIskurFallbackQueue,
  getIskurFallbackWeek,
  getIskurLeaderQueue,
  getIskurLeaderWeek,
} from "@/lib/client/iskur-weeks";
import {
  ISKUR_WEEK_SUMMARY_KEY,
  ISKUR_WEEK_TRACKING_KEY,
} from "@/lib/iskur-week-tracking";
import {
  decisionInput,
  emptyDecisionForm,
  ISKUR_REVIEW_QUEUE_KEY,
  ISKUR_WEEK_KEY,
  iskurFallbackWeekHref,
  iskurLeaderWeekHref,
  iskurWeekLabel,
  reasonNeeded,
} from "@/lib/iskur-weeks";
import { reportWeekStart, shiftReportDay } from "@/lib/peer-reports";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import type { IskurDecisionForm } from "@/types/iskur-weeks";

/** Whose review it is: a team leader's, or a program coordinator's for the weeks no leader can review. */
export interface IskurReviewer {
  /** null: a team leader's review; a program id: the coordinators' review of that program's fallback weeks. */
  programId: string | null;
}

function reviewHref(reviewer: IskurReviewer, weekId: string) {
  return reviewer.programId == null
    ? iskurLeaderWeekHref(weekId)
    : iskurFallbackWeekHref(reviewer.programId, weekId);
}

const reviewKey = (reviewer: IskurReviewer, weekId: string) =>
  ["iskur-review", reviewer.programId ?? "leader", weekId] as const;

export const iskurReviewQueueKey = (
  reviewer: IskurReviewer,
  weekStart: string | null,
) =>
  [
    ISKUR_REVIEW_QUEUE_KEY,
    reviewer.programId ?? "leader",
    weekStart ?? "current",
  ] as const;

/** "Haftalık kayıtlar": the people whose week the caller reviews, for one week. */
export function useIskurReviewQueue(
  reviewer: IskurReviewer,
  weekStart: string | null,
  enabled = true,
) {
  const query = useQuery({
    queryKey: iskurReviewQueueKey(reviewer, weekStart),
    queryFn: () =>
      reviewer.programId == null
        ? getIskurLeaderQueue(weekStart)
        : getIskurFallbackQueue(reviewer.programId, weekStart),
    enabled,
  });
  return {
    people: query.data?.people ?? [],
    loading: query.isPending && enabled,
    failed: query.isError,
    hrefOf: (weekId: string) => reviewHref(reviewer, weekId),
  };
}

/**
 * The coordinators' queue page (the leaders' weeks and the weeks of members without a leader), one week at a time
 * from this week back, so last week's waiting weeks are reachable too.
 */
export function useIskurFallbackQueue(programId: string) {
  const locale = useLocale();
  const [thisWeek] = useState(() => reportWeekStart(new Date()));
  const [weekStart, setWeekStart] = useState(thisWeek);
  const queue = useIskurReviewQueue({ programId }, weekStart);
  return {
    ...queue,
    weekLabel: iskurWeekLabel(weekStart, locale),
    isThisWeek: weekStart === thisWeek,
    previousWeek: () => setWeekStart((week) => shiftReportDay(week, -7)),
    nextWeek: () =>
      setWeekStart((week) =>
        week === thisWeek ? week : shiftReportDay(week, 7),
      ),
  };
}

/** One week under review (4.1) and the leader's Değerlendirme form. */
export function useIskurReview(reviewer: IskurReviewer, weekId: string) {
  const t = useTranslations("iskurReview");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<IskurDecisionForm>(emptyDecisionForm);
  const [pickedDays, setPickedDays] = useState<readonly string[]>([]);
  const query = useQuery({
    queryKey: reviewKey(reviewer, weekId),
    queryFn: () =>
      reviewer.programId == null
        ? getIskurLeaderWeek(weekId)
        : getIskurFallbackWeek(reviewer.programId, weekId),
    retry: (failures, error) =>
      !(error instanceof ClientApiError && error.status === 404) &&
      failures < 1,
  });
  const week = query.data ?? null;
  const daily = week?.frequency === IskurReportFrequency.Daily;
  const daysToDecide = week?.days.filter((day) => day.canDecide) ?? [];
  // Read off the days still waiting: another leader may have decided one meanwhile.
  const dates = daysToDecide
    .map((day) => day.date)
    .filter((date) => pickedDays.includes(date));
  const input = daily && dates.length === 0 ? null : decisionInput(form);
  const decide = useMutation({
    mutationFn: () => {
      if (!input) throw new Error(t("decisionIncomplete"));
      if (daily) {
        return reviewer.programId == null
          ? decideIskurLeaderDays(weekId, { ...input, dates })
          : decideIskurFallbackDays(reviewer.programId, weekId, {
              ...input,
              dates,
            });
      }
      return reviewer.programId == null
        ? decideIskurLeaderWeek(weekId, input)
        : decideIskurFallbackWeek(reviewer.programId, weekId, input);
    },
    onSuccess: (data: IskurLeaderWeek) => {
      queryClient.setQueryData(reviewKey(reviewer, weekId), data);
      void queryClient.invalidateQueries({
        queryKey: [ISKUR_REVIEW_QUEUE_KEY],
      });
      void queryClient.invalidateQueries({ queryKey: [ISKUR_WEEK_KEY] });
      void queryClient.invalidateQueries({
        queryKey: [ISKUR_WEEK_TRACKING_KEY],
      });
      void queryClient.invalidateQueries({
        queryKey: [ISKUR_WEEK_SUMMARY_KEY],
      });
      setForm(emptyDecisionForm());
      setPickedDays([]);
      showToast({ message: t("decided"), tone: ToastTone.Success });
    },
    onError: (failure: Error) => {
      // A refused decision usually means another leader decided first, or a day was sent again.
      void queryClient.invalidateQueries({
        queryKey: reviewKey(reviewer, weekId),
      });
      showToast({
        message: errorMessage(failure, t("decideFailed")),
        tone: ToastTone.Error,
      });
    },
  });
  const update = (patch: Partial<IskurDecisionForm>) =>
    setForm((current) => ({ ...current, ...patch }));
  const canDecide = week != null && (week.canDecide || daysToDecide.length > 0);
  return {
    week,
    daily,
    canDecide,
    daysToDecide,
    isPicked: (date: string) => dates.includes(date),
    toggleDay: (date: string) =>
      setPickedDays((picked) =>
        picked.includes(date)
          ? picked.filter((day) => day !== date)
          : [...picked, date],
      ),
    /** The other people of the queue: the reviewed person is the screen itself. */
    others:
      week?.queue.filter((row) => row.userId !== week.person.userId) ?? [],
    reasonNeeded: reasonNeeded(form),
    /** A coordinator's read-only look at a week its leader has not decided yet. */
    awaitingLeader:
      week !== null &&
      !canDecide &&
      (daily ? week.days : [week]).some(
        ({ status }) => status === IskurWeekStatus.Submitted,
      ),
    loading: query.isPending,
    notFound:
      query.error instanceof ClientApiError && query.error.status === 404,
    failed: query.isError,
    form,
    setDecision: (decision: IskurWeekDecision) => update({ decision }),
    setTimeMatchesWork: (value: boolean) => update({ timeMatchesWork: value }),
    setEffortDocumented: (value: boolean) =>
      update({ effortDocumented: value }),
    setOutputsSufficient: (value: boolean) =>
      update({ outputsSufficient: value }),
    setReason: (reason: string) => update({ reason }),
    canSubmit: input != null && !decide.isPending,
    submitting: decide.isPending,
    submit: () => {
      if (input && !decide.isPending) decide.mutate();
    },
    hrefOf: (id: string) => reviewHref(reviewer, id),
  };
}
