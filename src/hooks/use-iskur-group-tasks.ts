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
  IskurGroupTask,
  IskurGroupTaskInput,
  IskurGroupTasks,
} from "@/interfaces/iskur-group-tasks";
import type { IskurTaskKind } from "@/interfaces/iskur-tasks";
import { ToastTone } from "@/interfaces/toast";
import {
  copyIskurGroupTasks,
  createIskurGroupTask,
  deleteIskurGroupTask,
  editIskurGroupTask,
  getIskurGroupTasks,
} from "@/lib/client/iskur-group-tasks";
import {
  editGroupTaskForm,
  emptyGroupTaskForm,
  groupTaskDueRange,
  groupTaskInput,
  groupTaskTarget,
  stepGroupEstimate,
} from "@/lib/iskur-group-tasks";
import { estimateFromHours, isEstimateOverLimit } from "@/lib/iskur-tasks";
import { iskurWeekLabel } from "@/lib/iskur-weeks";
import { reportWeekStart, shiftReportWeek } from "@/lib/peer-reports";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import type {
  IskurGroupTaskForm,
  IskurGroupTaskTarget,
} from "@/types/iskur-group-tasks";

export const iskurGroupTasksQueryKey = (programId: string, weekStart: string) =>
  ["iskur-group-tasks", programId, weekStart] as const;

/** The dialog: a new task for a unit or team, or one being changed. */
interface OpenDialog {
  target: IskurGroupTaskTarget;
  task: IskurGroupTask | null;
}

/**
 * The coordinator's tasks of the week on the İŞKUR workspace: the week shown, the dialog that gives a unit or team a
 * task (or changes one), removing one, and copying last week's. The form is a draft over a fresh default, so it needs
 * no effect to follow the task it edits.
 */
export function useIskurGroupTasks(programId: string) {
  const t = useTranslations("iskurWorkspace.groupTasks");
  const locale = useLocale();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [thisWeek] = useState(() => reportWeekStart(new Date()));
  const [weekStart, setWeekStart] = useState(thisWeek);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [draft, setDraft] = useState<IskurGroupTaskForm | null>(null);
  const [deleting, setDeleting] = useState<IskurGroupTask | null>(null);
  // Sending a task longer than one may be opens the popup instead.
  const [overLimit, setOverLimit] = useState(false);

  const query = useQuery({
    queryKey: iskurGroupTasksQueryKey(programId, weekStart),
    queryFn: () => getIskurGroupTasks(programId, weekStart),
    placeholderData: keepPreviousData,
    // Leaders mark tasks done meanwhile; coming back to the tab shows where the teams stand.
    refetchOnWindowFocus: true,
  });
  // This week's answer says whether tasks can be given at all: an archived program takes none. Shared with the
  // query above while this week is shown.
  const thisWeekQuery = useQuery({
    queryKey: iskurGroupTasksQueryKey(programId, thisWeek),
    queryFn: () => getIskurGroupTasks(programId, thisWeek),
    refetchOnWindowFocus: true,
  });
  const week = query.data ?? null;
  // The last week stays on screen while the next loads, but nothing in it can be changed until it is there.
  const loadingWeek = query.isPlaceholderData;
  const editable = !loadingWeek && (week?.editable ?? false);

  const store = (data: IskurGroupTasks) => {
    queryClient.setQueryData(
      iskurGroupTasksQueryKey(programId, data.weekStart),
      data,
    );
    setWeekStart(data.weekStart);
  };
  const toastFailure = (failure: Error, fallback: string) =>
    showToast({
      message: errorMessage(failure, fallback),
      tone: ToastTone.Error,
    });

  const close = () => {
    setDialog(null);
    setDraft(null);
  };

  const save = useMutation({
    mutationFn: ({
      input,
      taskId,
    }: {
      input: IskurGroupTaskInput;
      taskId: string | null;
    }) =>
      taskId
        ? editIskurGroupTask(programId, taskId, input)
        : createIskurGroupTask(programId, input),
    onSuccess: (data, { taskId }) => {
      store(data);
      close();
      showToast({
        message: t(taskId ? "edited" : "created"),
        tone: ToastTone.Success,
      });
    },
    onError: (failure: Error) => toastFailure(failure, t("saveFailed")),
  });

  const remove = useMutation({
    mutationFn: (task: IskurGroupTask) =>
      deleteIskurGroupTask(programId, task.id),
    onSuccess: (data) => {
      store(data);
      setDeleting(null);
      showToast({ message: t("deleted"), tone: ToastTone.Success });
    },
    onError: (failure: Error) => {
      setDeleting(null);
      toastFailure(failure, t("deleteFailed"));
    },
  });

  const copy = useMutation({
    // The count before is taken with the week it is for, so moving to another week meanwhile does not skew it.
    mutationFn: ({ into }: { into: string; before: number }) =>
      copyIskurGroupTasks(programId, into),
    onSuccess: (data, { before }) => {
      const added = Math.max(0, data.tasks.length - before);
      store(data);
      showToast({
        message: added > 0 ? t("copied", { count: added }) : t("copiedNone"),
        tone: ToastTone.Success,
      });
    },
    onError: (failure: Error) => toastFailure(failure, t("copyFailed")),
  });

  const form =
    draft ??
    (dialog?.task ? editGroupTaskForm(dialog.task) : emptyGroupTaskForm());
  const update = (patch: Partial<IskurGroupTaskForm>) =>
    setDraft({ ...form, ...patch });
  const typedHours = form.estimateText?.trim() ?? "";
  // Hours that cannot be read stay in the field and hold the form back; an empty field is no estimate.
  const estimateUnread =
    typedHours !== "" && estimateFromHours(typedHours) === null;
  const input = dialog ? groupTaskInput(form, dialog.target, weekStart) : null;
  const unchanged =
    dialog?.task != null &&
    JSON.stringify(form) === JSON.stringify(editGroupTaskForm(dialog.task));

  return {
    isLoading: query.isPending,
    loadError: query.isError ? query.error : null,
    /**
     * This week never loaded, so whether tasks can be given is unknown: the card says so instead of hiding it. A
     * failed refetch over an answer already there keeps that answer and says nothing.
     */
    thisWeekError:
      thisWeekQuery.isError && thisWeekQuery.data === undefined
        ? thisWeekQuery.error
        : null,
    tasks: week?.tasks ?? [],
    loadingWeek,
    editable,
    weekStart,
    weekLabel: iskurWeekLabel(weekStart, locale),
    isThisWeek: weekStart === thisWeek,
    previousWeek: () => setWeekStart((shown) => shiftReportWeek(shown, -1)),
    nextWeek: () => setWeekStart((shown) => shiftReportWeek(shown, 1)),

    /**
     * False until this week is known to take tasks, for good in an archived program, and while another week loads,
     * so the dialog never opens on a week that is not there yet.
     */
    canGive: !loadingWeek && (thisWeekQuery.data?.editable ?? false),
    /** "Haftalık görev ver" on a unit or team: for the week shown when it takes tasks, otherwise for this week. */
    open: (target: IskurGroupTaskTarget) => {
      if (!editable) setWeekStart(thisWeek);
      setDraft(null);
      setDialog({ target, task: null });
    },
    startEdit: (task: IskurGroupTask) => {
      setDraft(null);
      setDialog({ target: groupTaskTarget(task), task });
    },
    dialogTarget: dialog?.target ?? null,
    editing: dialog?.task != null,
    form,
    dueRange: groupTaskDueRange(weekStart),
    setTitle: (title: string) => update({ title }),
    setKind: (kind: IskurTaskKind) => update({ kind }),
    setDueDate: (dueDate: string) => update({ dueDate }),
    setNeedsOutput: (needsOutput: boolean) => update({ needsOutput }),
    setDescription: (description: string) => update({ description }),
    lessTime: () =>
      update({
        estimatedMinutes: stepGroupEstimate(form.estimatedMinutes, -1),
        estimateText: null,
      }),
    moreTime: () =>
      update({
        estimatedMinutes: stepGroupEstimate(form.estimatedMinutes, 1),
        estimateText: null,
      }),
    typeEstimate: (estimateText: string) =>
      update({
        estimateText,
        estimatedMinutes:
          estimateText.trim() === ""
            ? null
            : (estimateFromHours(estimateText) ?? form.estimatedMinutes),
      }),
    /** Leaving the field: hours that were read show as the minutes they became. */
    settleEstimate: () => {
      if (form.estimateText !== null && !estimateUnread) {
        update({ estimateText: null });
      }
    },
    estimateUnread,
    overLimit,
    dismissOverLimit: () => setOverLimit(false),
    clearEstimate: () => update({ estimatedMinutes: null, estimateText: null }),
    canSubmit:
      input != null && !estimateUnread && !unchanged && !save.isPending,
    saving: save.isPending,
    submit: () => {
      if (!input || !dialog || estimateUnread || save.isPending) return;
      if (isEstimateOverLimit(input.estimatedMinutes)) setOverLimit(true);
      else save.mutate({ input, taskId: dialog.task?.id ?? null });
    },
    /**
     * Escape and "Vazgeç"; a save on its way keeps the dialog, so a refusal still finds the form. Escape on the popup
     * over it reaches both, and closes only the popup.
     */
    close: () => {
      if (!save.isPending && !overLimit) close();
    },

    deleting,
    askDelete: setDeleting,
    dismissDelete: () => {
      if (!remove.isPending) setDeleting(null);
    },
    confirmDelete: () => {
      if (deleting && !remove.isPending) remove.mutate(deleting);
    },
    isDeleting: remove.isPending,

    copyPreviousWeek: () => {
      if (!copy.isPending && week) {
        copy.mutate({ into: weekStart, before: week.tasks.length });
      }
    },
    copying: copy.isPending,
  };
}

export type IskurGroupTasksState = ReturnType<typeof useIskurGroupTasks>;
