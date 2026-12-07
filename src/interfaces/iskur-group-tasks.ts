import type { IskurTaskKind } from "@/interfaces/iskur-tasks";

/**
 * The coordinator's tasks of the week for a unit or a team (backend `IskurGroupTasksResponse`,
 * `IskurTeamGroupTasksResponse`). They land with the team leaders, who split them into person tasks; only those count
 * toward anyone's team time.
 */

export enum IskurGroupTaskScope {
  Unit = "UNIT",
  Team = "TEAM",
}

/** One team the task reaches: its leaders' "Tamamlandı" and how many person tasks they made from it. */
export interface IskurGroupTaskTeamProgress {
  teamId: string;
  teamName: string;
  done: boolean;
  completedAt: string | null;
  completedByName: string | null;
  outputLink: string | null;
  outputNote: string | null;
  personTaskCount: number;
}

export interface IskurGroupTask {
  id: string;
  scope: IskurGroupTaskScope;
  unitId: string;
  unitName: string;
  teamId: string | null;
  teamName: string | null;
  title: string;
  kind: IskurTaskKind;
  /** A per-person guide for the leaders, never counted as anyone's time. */
  estimatedMinutes: number | null;
  /** "yyyy-mm-dd", within the week. */
  dueDate: string | null;
  needsOutput: boolean;
  description: string | null;
  createdByName: string | null;
  teams: IskurGroupTaskTeamProgress[];
}

export interface IskurGroupTasks {
  /** The Monday, "yyyy-mm-dd". */
  weekStart: string;
  /** False for a past week (kept as a record) or an archived program. */
  editable: boolean;
  tasks: IskurGroupTask[];
}

/** The coordinator's form as sent; the target and the week are fixed once the task exists. */
export interface IskurGroupTaskInput {
  scope: IskurGroupTaskScope;
  targetId: string;
  weekStart: string;
  title: string;
  kind: IskurTaskKind;
  estimatedMinutes: number | null;
  dueDate: string | null;
  needsOutput: boolean;
  description: string | null;
}

/** One of the coordinator's tasks as a team sees it in Ekibim: its own team's "Tamamlandı" only. */
export interface IskurTeamGroupTask {
  id: string;
  scope: IskurGroupTaskScope;
  title: string;
  kind: IskurTaskKind;
  estimatedMinutes: number | null;
  dueDate: string | null;
  needsOutput: boolean;
  description: string | null;
  createdByName: string | null;
  done: boolean;
  completedAt: string | null;
  completedByName: string | null;
  outputLink: string | null;
  outputNote: string | null;
  personTaskCount: number;
}

export interface IskurTeamGroupTasks {
  weekStart: string;
  /** The caller leads the team, so they split the tasks and mark them done; members only read. */
  canManage: boolean;
  tasks: IskurTeamGroupTask[];
}

/** A leader's "Tamamlandı": an output link or a note, both optional unless the task asks for an output. */
export interface IskurGroupTaskDoneInput {
  outputLink: string | null;
  outputNote: string | null;
}
