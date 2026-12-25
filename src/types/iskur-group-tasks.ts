import type { IskurGroupTaskScope } from "@/interfaces/iskur-group-tasks";
import type { IskurTaskKind } from "@/interfaces/iskur-tasks";

/** UI-only shapes for the coordinator's tasks of the week; none of these cross the API. */

/** The unit or team a coordinator gives a task to, with its name for the dialog's title. */
export interface IskurGroupTaskTarget {
  scope: IskurGroupTaskScope;
  targetId: string;
  name: string;
}

export interface IskurGroupTaskForm {
  title: string;
  kind: IskurTaskKind;
  /** null: no guide for the leaders. */
  estimatedMinutes: number | null;
  /** The hours as they are being typed; null shows the minutes. */
  estimateText: string | null;
  /** "yyyy-mm-dd" within the week, or "" for none. */
  dueDate: string;
  needsOutput: boolean;
  description: string;
}

/** A leader's "Tamamlandı" for their team, before it is sent. */
export interface IskurGroupTaskDoneForm {
  outputLink: string;
  outputNote: string;
}
