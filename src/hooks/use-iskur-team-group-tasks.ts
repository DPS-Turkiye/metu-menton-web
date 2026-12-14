"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import type {
  IskurGroupTaskDoneInput,
  IskurTeamGroupTask,
  IskurTeamGroupTasks,
} from "@/interfaces/iskur-group-tasks";
import { ToastTone } from "@/interfaces/toast";
import {
  getIskurTeamGroupTasks,
  markIskurGroupTaskDone,
  reopenIskurGroupTask,
} from "@/lib/client/iskur-group-tasks";
import { groupTaskDoneInput, leaderCanActOn } from "@/lib/iskur-group-tasks";
import { isHttpsLink } from "@/lib/iskur-tasks";
import { iskurWeekLabel } from "@/lib/iskur-weeks";
import { reportWeekStart } from "@/lib/peer-reports";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import type { IskurGroupTaskDoneForm } from "@/types/iskur-group-tasks";

/** Every cached week of the team's tasks from the coordinator starts with this. */
export const ISKUR_TEAM_GROUP_TASKS_KEY = "iskur-team-group-tasks";

export const iskurTeamGroupTasksQueryKey = (weekStart: string) =>
  [ISKUR_TEAM_GROUP_TASKS_KEY, weekStart] as const;

const EMPTY_DONE_FORM: IskurGroupTaskDoneForm = {
  outputLink: "",
  outputNote: "",
};

/**
 * Ekibim's "Koordinatörün bu haftaki görevleri" for the week Ekibim shows: the tasks the coordinator gave the team or
 * its unit, and the leader's "Tamamlandı" (with an optional output) and "Geri al". Members only read. It waits for
 * Ekibim to find the caller's team.
 */
export function useIskurTeamGroupTasks(weekStart: string, enabled: boolean) {
  const t = useTranslations("iskurTeam.groupTasks");
  const locale = useLocale();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [thisWeek] = useState(() => reportWeekStart(new Date()));
  const [completing, setCompleting] = useState<IskurTeamGroupTask | null>(null);
  const [doneForm, setDoneForm] = useState(EMPTY_DONE_FORM);

  const query = useQuery({
    queryKey: iskurTeamGroupTasksQueryKey(weekStart),
    queryFn: () => getIskurTeamGroupTasks(weekStart),
    enabled,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
  const data = query.data ?? null;

  const store = (answer: IskurTeamGroupTasks) =>
    queryClient.setQueryData(
      iskurTeamGroupTasksQueryKey(answer.weekStart),
      answer,
    );
  const toastFailure = (failure: Error, fallback: string) =>
    showToast({
      message: errorMessage(failure, fallback),
      tone: ToastTone.Error,
    });
  const closeDone = () => {
    setCompleting(null);
    setDoneForm(EMPTY_DONE_FORM);
  };

  const markDone = useMutation({
    mutationFn: ({
      task,
      input,
    }: {
      task: IskurTeamGroupTask;
      input: IskurGroupTaskDoneInput;
    }) => markIskurGroupTaskDone(task.id, input),
    onSuccess: (answer) => {
      store(answer);
      closeDone();
      showToast({ message: t("markedDone"), tone: ToastTone.Success });
    },
    onError: (failure: Error) => toastFailure(failure, t("doneFailed")),
  });

  const reopen = useMutation({
    mutationFn: (task: IskurTeamGroupTask) => reopenIskurGroupTask(task.id),
    onSuccess: (answer) => {
      store(answer);
      showToast({ message: t("reopened"), tone: ToastTone.Success });
    },
    onError: (failure: Error) => toastFailure(failure, t("reopenFailed")),
  });

  const doneInput = completing
    ? groupTaskDoneInput(doneForm, completing.needsOutput)
    : null;

  return {
    isLoading: query.isPending,
    loadError: query.isError ? query.error : null,
    tasks: data?.tasks ?? [],
    loadingWeek: query.isPlaceholderData,
    /** The card says "bu haftaki" only for this week, and names the week otherwise. */
    isThisWeek: weekStart === thisWeek,
    weekLabel: iskurWeekLabel(weekStart, locale),
    /** The caller leads the team, the week is still open to them, and it is the week shown, not the last one. */
    canManage:
      !query.isPlaceholderData &&
      (data?.canManage ?? false) &&
      leaderCanActOn(weekStart, thisWeek),

    completing,
    startDone: (task: IskurTeamGroupTask) => {
      setDoneForm(EMPTY_DONE_FORM);
      setCompleting(task);
    },
    doneForm,
    setOutputLink: (outputLink: string) =>
      setDoneForm((form) => ({ ...form, outputLink })),
    setOutputNote: (outputNote: string) =>
      setDoneForm((form) => ({ ...form, outputNote })),
    /** A link typed that is not an https address, said under the field. */
    linkInvalid:
      doneForm.outputLink.trim() !== "" && !isHttpsLink(doneForm.outputLink),
    canSubmitDone: doneInput != null && !markDone.isPending,
    submittingDone: markDone.isPending,
    submitDone: () => {
      if (completing && doneInput && !markDone.isPending) {
        markDone.mutate({ task: completing, input: doneInput });
      }
    },
    /** Escape and "Vazgeç"; a mark on its way keeps the dialog, so a refusal still finds what was typed. */
    closeDone: () => {
      if (!markDone.isPending) closeDone();
    },

    reopen: (task: IskurTeamGroupTask) => {
      if (!reopen.isPending) reopen.mutate(task);
    },
    reopening: reopen.isPending,
  };
}

export type IskurTeamGroupTasksState = ReturnType<
  typeof useIskurTeamGroupTasks
>;
