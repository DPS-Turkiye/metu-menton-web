import type {
  IskurWeekDecision,
  IskurWorkEntryKind,
} from "@/interfaces/iskur-weeks";
import type { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import type { Keyed } from "@/lib/keyed-list";

/** UI-only shapes for Bu Haftam, Çalışma kaydı and the leader's review; none of these cross the API. */

/** One log line while it is edited; minutes stay a string while typed. */
export type IskurEntryDraft = Keyed<{
  date: string;
  kind: IskurWorkEntryKind;
  taskId: string | null;
  supportActivityId: string | null;
  title: string;
  minutes: string;
  output: string;
  note: string;
}>;

/** Why a log line cannot be saved yet. */
export enum IskurLineProblem {
  Minutes = "minutes",
  Title = "title",
  Activity = "activity",
}

export enum IskurLineKind {
  Support = "support",
  Task = "task",
  Team = "team",
}

/** How a day of the log reads on screen, for the intern and the reviewer. */
export enum IskurDayStanding {
  NotSent = "notSent",
  Missed = "missed",
  /** Sent for the reviewer to read; only the week is decided. */
  Sent = "sent",
  Waiting = "waiting",
  Approved = "approved",
  RevisionRequested = "revisionRequested",
  Rejected = "rejected",
}

export enum IskurTodoKind {
  Task = "task",
  Reports = "reports",
  Support = "support",
  Request = "request",
  MissingDay = "missingDay",
  UnloggedTask = "unloggedTask",
  Revision = "revision",
  DayRevision = "dayRevision",
  UnsentDays = "unsentDays",
  Submit = "submit",
  FridaySubmit = "fridaySubmit",
}

/** A line of the İŞKUR home's "Yapılacaklar". */
export type IskurTodo =
  | {
      kind: IskurTodoKind.Task;
      taskId: string;
      title: string;
      dueDate: string;
      needsOutput: boolean;
    }
  | { kind: IskurTodoKind.Reports; count: number }
  | { kind: IskurTodoKind.Support }
  | {
      kind: IskurTodoKind.Request;
      requestId: string;
      menteeName: string;
      category: PeerTopicCategory;
      createdAt: string;
    }
  /** A past work day of this week with nothing logged; `plannedMinutes` comes from the intern's schedule. */
  | {
      kind: IskurTodoKind.MissingDay;
      weekStart: string;
      date: string;
      plannedMinutes: number;
    }
  /** A task finished or handed over with a time on it, but with no line in the log, so its time counts nowhere. */
  | {
      kind: IskurTodoKind.UnloggedTask;
      taskId: string;
      title: string;
      minutes: number;
      weekStart: string;
      /** The day the log opens on: a last-week task's due date (or an open day), or null for today in this week. */
      day: string | null;
    }
  /** A week sent back by the leader; `previous` when it is last week's. */
  | {
      kind: IskurTodoKind.Revision;
      weekStart: string;
      previous: boolean;
      reason: string | null;
    }
  /** A day sent back by the reviewer, in a program that approves days. */
  | {
      kind: IskurTodoKind.DayRevision;
      weekStart: string;
      date: string;
      reason: string | null;
    }
  /** The past days of a week with logged work that were not sent, oldest first. */
  | { kind: IskurTodoKind.UnsentDays; weekStart: string; dates: string[] }
  /** A week ready to send that is not sent yet. */
  | { kind: IskurTodoKind.Submit; weekStart: string; previous: boolean }
  /** Friday, and this week is not sent yet: the program sends the weekly summary to the leader on Fridays. */
  | { kind: IskurTodoKind.FridaySubmit; weekStart: string };

export interface IskurDecisionForm {
  decision: IskurWeekDecision | null;
  timeMatchesWork: boolean;
  effortDocumented: boolean;
  outputsSufficient: boolean;
  reason: string;
}
