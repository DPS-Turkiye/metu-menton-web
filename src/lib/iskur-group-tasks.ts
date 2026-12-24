import {
  IskurGroupTaskScope,
  type IskurGroupTask,
  type IskurGroupTaskDoneInput,
  type IskurGroupTaskInput,
  type IskurTeamGroupTask,
} from "@/interfaces/iskur-group-tasks";
import { IskurTaskKind } from "@/interfaces/iskur-tasks";
import {
  isHttpsLink,
  ISKUR_TASK_DEFAULT_MINUTES,
  stepEstimate,
} from "@/lib/iskur-tasks";
import { shiftReportDay, shiftReportWeek } from "@/lib/peer-reports";
import type {
  IskurGroupTaskDoneForm,
  IskurGroupTaskForm,
  IskurGroupTaskTarget,
} from "@/types/iskur-group-tasks";
import type { IskurAssignForm } from "@/types/iskur-tasks";

/** A new task for the week: a team task with the leaders' usual two-hour guide and no date. */
export function emptyGroupTaskForm(): IskurGroupTaskForm {
  return {
    title: "",
    kind: IskurTaskKind.TeamTask,
    estimatedMinutes: ISKUR_TASK_DEFAULT_MINUTES,
    estimateText: null,
    dueDate: "",
    needsOutput: false,
    description: "",
  };
}

/** A task back in the form, for "Düzenle". */
export function editGroupTaskForm(task: IskurGroupTask): IskurGroupTaskForm {
  return {
    title: task.title,
    kind: task.kind,
    estimatedMinutes: task.estimatedMinutes,
    estimateText: null,
    dueDate: task.dueDate ?? "",
    needsOutput: task.needsOutput,
    description: task.description ?? "",
  };
}

/** The unit or team a task was given to, as the form sends it again on an edit. */
export function groupTaskTarget(task: IskurGroupTask): IskurGroupTaskTarget {
  return task.scope === IskurGroupTaskScope.Team && task.teamId
    ? {
        scope: IskurGroupTaskScope.Team,
        targetId: task.teamId,
        name: task.teamName ?? "",
      }
    : {
        scope: IskurGroupTaskScope.Unit,
        targetId: task.unitId,
        name: task.unitName,
      };
}

/** What the form sends; null while it has no title. */
export function groupTaskInput(
  form: IskurGroupTaskForm,
  target: IskurGroupTaskTarget,
  weekStart: string,
): IskurGroupTaskInput | null {
  const title = form.title.trim();
  if (!title) return null;
  return {
    scope: target.scope,
    targetId: target.targetId,
    weekStart,
    title,
    kind: form.kind,
    estimatedMinutes: form.estimatedMinutes,
    dueDate: form.dueDate || null,
    needsOutput: form.needsOutput,
    description: form.description.trim() || null,
  };
}

/** One step on the guide; from "no guide" a step up starts at the leaders' default. */
export function stepGroupEstimate(minutes: number | null, direction: 1 | -1) {
  return minutes == null
    ? ISKUR_TASK_DEFAULT_MINUTES
    : stepEstimate(minutes, direction);
}

/** The days a due date may take: the week's Monday to Sunday. */
export function groupTaskDueRange(weekStart: string) {
  return { min: weekStart, max: shiftReportDay(weekStart, 6) };
}

/** "2/3 ekip tamamladı": the teams that marked the task done, of all it reaches. */
export function groupTaskProgress(task: IskurGroupTask) {
  return {
    done: task.teams.filter((team) => team.done).length,
    total: task.teams.length,
  };
}

/**
 * "Göreve dönüştür": the leader's Görev ata form filled from the coordinator's task. The person stays the form's
 * default, the guide stays two hours when the coordinator gave none, and the date is the task's own (or its week's
 * Monday), never before today.
 */
export function groupTaskAssignForm(
  base: IskurAssignForm,
  task: IskurTeamGroupTask,
  weekStart: string,
  today: string,
): IskurAssignForm {
  const due = task.dueDate ?? weekStart;
  return {
    ...base,
    title: task.title,
    kind: task.kind,
    estimatedMinutes: task.estimatedMinutes ?? base.estimatedMinutes,
    dueDate: due >= today ? due : today,
    needsOutput: task.needsOutput,
    description: task.description ?? "",
    groupTask: { id: task.id, title: task.title },
  };
}

/** A leader acts on this week's and last week's tasks; older weeks stay a record, and a later week waits for its start. */
export function leaderCanActOn(weekStart: string, thisWeek: string) {
  return weekStart >= shiftReportWeek(thisWeek, -1) && weekStart <= thisWeek;
}

/**
 * What "Tamamlandı" sends; null while the link is not an https address, or while a task that asks for an output has
 * neither a link nor a note.
 */
export function groupTaskDoneInput(
  form: IskurGroupTaskDoneForm,
  needsOutput: boolean,
): IskurGroupTaskDoneInput | null {
  const outputLink = form.outputLink.trim() || null;
  const outputNote = form.outputNote.trim() || null;
  if (outputLink && !isHttpsLink(outputLink)) return null;
  if (needsOutput && !outputLink && !outputNote) return null;
  return { outputLink, outputNote };
}
