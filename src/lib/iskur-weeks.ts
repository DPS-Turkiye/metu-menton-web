import { IskurTaskStatus } from "@/interfaces/iskur-tasks";
import {
  IskurReportFrequency,
  IskurWeekDecision,
  IskurWeekStatus,
  IskurWorkEntryKind,
  type IskurReportedDay,
  type IskurWeek,
  type IskurWeekDecisionInput,
  type IskurWeekTask,
  type IskurWorkEntry,
  type IskurWorkEntryInput,
} from "@/interfaces/iskur-weeks";
import { parseMinutes } from "@/lib/iskur-tasks";
import { ISKUR_MINUTES_PER_DAY } from "@/lib/iskur-workspace";
import { withKey, withKeys } from "@/lib/keyed-list";
import { reportWeekLabel } from "@/lib/peer-daily-report";
import { PEER_MENTOR_GIVE_HREF } from "@/lib/peer-mentoring";
import { shiftReportDay } from "@/lib/peer-reports";
import {
  IskurDayStanding,
  IskurLineKind,
  IskurLineProblem,
  IskurTodoKind,
  type IskurDecisionForm,
  type IskurEntryDraft,
  type IskurTodo,
} from "@/types/iskur-weeks";

/** The backend's limits (`iskur_work_entry`): a day is one work day, 7.5 hours. */
export const ISKUR_DAY_MINUTES = ISKUR_MINUTES_PER_DAY;
export const ISKUR_ENTRY_TITLE_MAX = 200;
export const ISKUR_WEEK_ENTRIES_MAX = 60;
export const ISKUR_SUPPORT_DEFAULT_MINUTES = 60;

const ISKUR_WEEK_DAYS = 7;

/** An İŞKUR week is Monday to Sunday: onboarding offers every day as a work day, and the backend takes lines on each. */
export function iskurWeekDays(weekStart: string): string[] {
  return Array.from({ length: ISKUR_WEEK_DAYS }, (_, offset) =>
    shiftReportDay(weekStart, offset),
  );
}

/** "23–29 Kasım 2026". */
export function iskurWeekLabel(weekStart: string, locale: string): string {
  return reportWeekLabel(weekStart, locale, iskurWeekDays(weekStart));
}

export const ISKUR_WORK_LOG_HREF = "/student/work-log";

/** Query-key prefixes: every cached week, and every review queue, starts with one of these. */
export const ISKUR_WEEK_KEY = "iskur-week";

/** A week in the cache; null is this week, whichever Monday that is. */
export const iskurWeekQueryKey = (weekStart: string | null) =>
  [ISKUR_WEEK_KEY, weekStart ?? "current"] as const;
export const ISKUR_REVIEW_QUEUE_KEY = "iskur-review-queue";

/** Çalışma kaydı on a week, daily or weekly, optionally opened on one day. */
export function iskurWorkLogHref(
  weekStart: string,
  weekly = false,
  day: string | null = null,
) {
  const base = `${ISKUR_WORK_LOG_HREF}?view=${weekly ? "weekly" : "daily"}&week=${weekStart}`;
  return day ? `${base}&day=${day}` : base;
}

export function iskurLeaderWeekHref(weekId: string) {
  return `/student/team/weeks/${encodeURIComponent(weekId)}`;
}

export function iskurFallbackWeekHref(programId: string, weekId: string) {
  return `/coordinator/programs/${encodeURIComponent(programId)}/iskur/weeks/${encodeURIComponent(weekId)}`;
}

export function iskurFallbackQueueHref(programId: string) {
  return `/coordinator/programs/${encodeURIComponent(programId)}/iskur/weeks`;
}

/** Logged against the target, 0–100; null without a target. */
export function percentOf(logged: number, target: number | null | undefined) {
  if (target == null || target <= 0) return null;
  return Math.min(100, Math.round((logged / target) * 100));
}

export function entryDrafts(
  entries: readonly IskurWorkEntry[],
): IskurEntryDraft[] {
  return withKeys(
    entries.map((entry) => ({
      date: entry.date,
      kind: entry.kind,
      taskId: entry.taskId,
      supportActivityId: entry.supportActivityId,
      title: entry.title,
      minutes: String(entry.minutes),
      output: entry.output ?? "",
      note: entry.note ?? "",
    })),
  );
}

type LoggableTask = Pick<
  IskurWeekTask,
  "id" | "title" | "estimatedMinutes" | "actualMinutes"
>;

/**
 * The minutes to start a task's line with: what the week's lines leave of the time the intern entered on the task, or
 * of its estimate before they did. A line holds one work day at most, so a longer task takes several.
 */
function startingMinutes(
  task: LoggableTask,
  lines: readonly IskurEntryDraft[],
): string {
  const logged = lines
    .filter((line) => line.taskId === task.id)
    .reduce((total, line) => total + (parseMinutes(line.minutes) ?? 0), 0);
  const left = Math.min(
    (task.actualMinutes ?? task.estimatedMinutes) - logged,
    ISKUR_DAY_MINUTES,
  );
  return left > 0 ? String(left) : "";
}

/** A new team line on a day, optionally on one of the week's tasks; `lines` are the week's lines so far. */
export function teamDraft(
  date: string,
  task: LoggableTask | null,
  lines: readonly IskurEntryDraft[] = [],
): IskurEntryDraft {
  return withKey({
    date,
    kind: IskurWorkEntryKind.Team,
    taskId: task?.id ?? null,
    supportActivityId: null,
    title: task?.title ?? "",
    minutes: task ? startingMinutes(task, lines) : "",
    output: "",
    note: "",
  });
}

/** What stops a line from being saved, shown next to it; null when it is fine. */
export function lineProblem(draft: IskurEntryDraft): IskurLineProblem | null {
  const minutes = parseMinutes(draft.minutes);
  if (minutes == null || minutes > ISKUR_DAY_MINUTES) {
    return IskurLineProblem.Minutes;
  }
  if (draft.kind === IskurWorkEntryKind.SupportActivity) {
    return draft.supportActivityId ? null : IskurLineProblem.Activity;
  }
  return draft.title.trim() || draft.taskId ? null : IskurLineProblem.Title;
}

/** What a line is, for its badge: a support activity, a line on a task, or free team work. */
export function lineKind(
  draft: IskurEntryDraft,
  taskIds: readonly string[],
): IskurLineKind {
  if (draft.kind === IskurWorkEntryKind.SupportActivity) {
    return IskurLineKind.Support;
  }
  return draft.taskId && taskIds.includes(draft.taskId)
    ? IskurLineKind.Task
    : IskurLineKind.Team;
}

/**
 * The drafts as the backend takes them; null while a line has a problem, a day passes one work day, or the week
 * has more lines than the backend keeps.
 */
export function entriesInput(
  drafts: readonly IskurEntryDraft[],
): IskurWorkEntryInput[] | null {
  if (drafts.length > ISKUR_WEEK_ENTRIES_MAX) return null;
  const lines: IskurWorkEntryInput[] = [];
  for (const draft of drafts) {
    const minutes = parseMinutes(draft.minutes);
    if (minutes == null || lineProblem(draft) != null) return null;
    const support = draft.kind === IskurWorkEntryKind.SupportActivity;
    const title = draft.title.trim();
    lines.push({
      date: draft.date,
      kind: draft.kind,
      taskId: support ? null : draft.taskId,
      supportActivityId: support ? draft.supportActivityId : null,
      title: support ? null : title || null,
      minutes,
      output: support ? null : draft.output.trim() || null,
      note: support ? null : draft.note.trim() || null,
    });
  }
  return overflowingDays(drafts).length > 0 ? null : lines;
}

const SENT_STANDINGS: Record<IskurWeekStatus, IskurDayStanding> = {
  [IskurWeekStatus.Draft]: IskurDayStanding.NotSent,
  [IskurWeekStatus.Submitted]: IskurDayStanding.Waiting,
  [IskurWeekStatus.Approved]: IskurDayStanding.Approved,
  [IskurWeekStatus.RevisionRequested]: IskurDayStanding.RevisionRequested,
  [IskurWeekStatus.Rejected]: IskurDayStanding.Rejected,
};

/** Where a day stands. When only the week is decided, a sent day waits for nothing: it is just sent. */
export function dayStanding(
  day: Pick<IskurReportedDay, "status" | "missed">,
  frequency: IskurReportFrequency,
): IskurDayStanding {
  if (day.status == null) {
    return day.missed ? IskurDayStanding.Missed : IskurDayStanding.NotSent;
  }
  return frequency === IskurReportFrequency.Both
    ? IskurDayStanding.Sent
    : SENT_STANDINGS[day.status];
}

/** A sent day whose lines can no longer change; a day sent back opens again. */
export function isDayLocked(week: IskurWeek, date: string) {
  const day = week.days.find((candidate) => candidate.date === date);
  return day?.status != null && !day.editable;
}

/** Minutes typed for a day so far; a line not yet a number counts as zero. */
export function dayMinutes(drafts: readonly IskurEntryDraft[], date: string) {
  return drafts
    .filter((draft) => draft.date === date)
    .reduce((total, draft) => total + (parseMinutes(draft.minutes) ?? 0), 0);
}

/** The peer mentoring of a day that comes from meetings and Faaliyet Raporum, not from the log's own lines. */
export function dayMentoringMinutes(week: IskurWeek, date: string) {
  return week.mentoring.days.find((day) => day.date === date)?.minutes ?? 0;
}

/** The days whose lines pass one work day. */
export function overflowingDays(drafts: readonly IskurEntryDraft[]) {
  const days = [...new Set(drafts.map((draft) => draft.date))];
  return days.filter((day) => dayMinutes(drafts, day) > ISKUR_DAY_MINUTES);
}

/** Bu Haftam's "Yapılacaklar": open tasks, meeting reports still to send, and the support-activity prompt. */
export function weekTodos(week: IskurWeek): IskurTodo[] {
  const todos: IskurTodo[] = week.tasks
    .filter((task) => task.status === IskurTaskStatus.Open)
    .map((task) => ({
      kind: IskurTodoKind.Task,
      taskId: task.id,
      title: task.title,
      dueDate: task.dueDate,
      needsOutput: task.needsOutput,
    }));
  const reports = week.mentoring.reportsDue - week.mentoring.reportsSubmitted;
  if (reports > 0)
    todos.unshift({ kind: IskurTodoKind.Reports, count: reports });
  if (week.needsSupportActivity) todos.push({ kind: IskurTodoKind.Support });
  return todos;
}

/** Where the meeting reports are written: "Faaliyet Raporum" on the Mentorluk Ver side. */
export const PEER_REPORTS_HREF = `${PEER_MENTOR_GIVE_HREF}&tab=report`;

/** A stable key for a to-do line. */
export function todoKey(todo: IskurTodo): string {
  switch (todo.kind) {
    case IskurTodoKind.Task:
    case IskurTodoKind.UnloggedTask:
      return `${todo.kind}-${todo.taskId}`;
    case IskurTodoKind.Request:
      return `${todo.kind}-${todo.requestId}`;
    case IskurTodoKind.MissingDay:
    case IskurTodoKind.DayRevision:
      return `${todo.kind}-${todo.date}`;
    case IskurTodoKind.UnsentDays:
    case IskurTodoKind.Revision:
    case IskurTodoKind.Submit:
    case IskurTodoKind.FridaySubmit:
      return `${todo.kind}-${todo.weekStart}`;
    case IskurTodoKind.Reports:
    case IskurTodoKind.Support:
      return todo.kind;
  }
}

export function emptyDecisionForm(): IskurDecisionForm {
  return {
    decision: null,
    timeMatchesWork: false,
    effortDocumented: false,
    outputsSufficient: false,
    reason: "",
  };
}

/** The leader's decision as the backend takes it; null without a decision, or without a reason when one is needed. */
export function decisionInput(
  form: IskurDecisionForm,
): IskurWeekDecisionInput | null {
  if (form.decision == null) return null;
  const reason = form.reason.trim();
  if (form.decision !== IskurWeekDecision.Approve && !reason) return null;
  return {
    decision: form.decision,
    timeMatchesWork: form.timeMatchesWork,
    effortDocumented: form.effortDocumented,
    outputsSufficient: form.outputsSufficient,
    reason: reason || null,
  };
}

/** Whether the chosen decision needs a written reason (a revision or a rejection). */
export function reasonNeeded(form: IskurDecisionForm) {
  return form.decision != null && form.decision !== IskurWeekDecision.Approve;
}
