import {
  IskurGroupTaskScope,
  type IskurGroupTask,
  type IskurGroupTasks,
  type IskurTeamGroupTask,
  type IskurTeamGroupTasks,
} from "@/interfaces/iskur-group-tasks";
import { IskurTaskKind } from "@/interfaces/iskur-tasks";

export const GROUP_TASK_ID = "00000000-0000-4000-8000-0000000000c1";
export const GROUP_WEEK = "2026-12-07";

/** A unit task of the week, done by one of its two teams. */
export function createIskurGroupTask(
  overrides: Partial<IskurGroupTask> = {},
): IskurGroupTask {
  return {
    id: GROUP_TASK_ID,
    scope: IskurGroupTaskScope.Unit,
    unitId: "unit1",
    unitName: "Kreatif ve Dijital Üretim",
    teamId: null,
    teamName: null,
    title: "Bilim Sohbetleri afişleri",
    kind: IskurTaskKind.Event,
    estimatedMinutes: 120,
    dueDate: "2026-12-11",
    needsOutput: true,
    description: "A3 afiş için iki öneri",
    createdByName: "Selin Er",
    teams: [
      {
        teamId: "t1",
        teamName: "Medya ve Kreatif Üretim",
        done: true,
        completedAt: "2026-12-10T12:00:00Z",
        completedByName: "Zeynep Kaya",
        outputLink: "https://example.test/afis.pdf",
        outputNote: null,
        personTaskCount: 2,
      },
      {
        teamId: "t2",
        teamName: "Dijital Dönüşüm ve Teknoloji",
        done: false,
        completedAt: null,
        completedByName: null,
        outputLink: null,
        outputNote: null,
        personTaskCount: 0,
      },
    ],
    ...overrides,
  };
}

export function createIskurGroupTasks(
  overrides: Partial<IskurGroupTasks> = {},
): IskurGroupTasks {
  return {
    weekStart: GROUP_WEEK,
    editable: true,
    tasks: [createIskurGroupTask()],
    ...overrides,
  };
}

/** The same unit task as Ekibim shows it to one team: still open, no person tasks yet. */
export function createIskurTeamGroupTask(
  overrides: Partial<IskurTeamGroupTask> = {},
): IskurTeamGroupTask {
  return {
    id: GROUP_TASK_ID,
    scope: IskurGroupTaskScope.Unit,
    title: "Bilim Sohbetleri afişleri",
    kind: IskurTaskKind.Event,
    estimatedMinutes: 120,
    dueDate: "2026-12-11",
    needsOutput: true,
    description: "A3 afiş için iki öneri",
    createdByName: "Selin Er",
    done: false,
    completedAt: null,
    completedByName: null,
    outputLink: null,
    outputNote: null,
    personTaskCount: 0,
    ...overrides,
  };
}

export function createIskurTeamGroupTasks(
  overrides: Partial<IskurTeamGroupTasks> = {},
): IskurTeamGroupTasks {
  return {
    weekStart: GROUP_WEEK,
    canManage: true,
    tasks: [createIskurTeamGroupTask()],
    ...overrides,
  };
}
