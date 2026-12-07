import { describe, expect, it } from "vitest";

import { IskurGroupTaskScope } from "@/interfaces/iskur-group-tasks";
import { IskurTaskKind } from "@/interfaces/iskur-tasks";
import {
  editGroupTaskForm,
  emptyGroupTaskForm,
  groupTaskDueRange,
  groupTaskInput,
  groupTaskProgress,
  groupTaskTarget,
  stepGroupEstimate,
} from "@/lib/iskur-group-tasks";
import { ISKUR_TASK_DEFAULT_MINUTES } from "@/lib/iskur-tasks";
import { createIskurGroupTask } from "@test/fixtures/iskur-group-tasks";

const unit = {
  scope: IskurGroupTaskScope.Unit,
  targetId: "unit1",
  name: "Kreatif",
};

describe("iskur group tasks", () => {
  it("starts a new task as a team task with the leaders' usual guide and no date", () => {
    expect(emptyGroupTaskForm()).toEqual({
      title: "",
      kind: IskurTaskKind.TeamTask,
      estimatedMinutes: ISKUR_TASK_DEFAULT_MINUTES,
      dueDate: "",
      needsOutput: false,
      description: "",
    });
  });

  it("puts a task back in the form, empty fields as blanks", () => {
    expect(
      editGroupTaskForm(
        createIskurGroupTask({ dueDate: null, description: null }),
      ),
    ).toMatchObject({ dueDate: "", description: "" });
  });

  it("names a task's target as it was given", () => {
    expect(groupTaskTarget(createIskurGroupTask())).toEqual({
      scope: IskurGroupTaskScope.Unit,
      targetId: "unit1",
      name: "Kreatif ve Dijital Üretim",
    });
    expect(
      groupTaskTarget(
        createIskurGroupTask({
          scope: IskurGroupTaskScope.Team,
          teamId: "t1",
          teamName: "Medya",
        }),
      ),
    ).toEqual({
      scope: IskurGroupTaskScope.Team,
      targetId: "t1",
      name: "Medya",
    });
  });

  it("sends a trimmed form, blanks as null, and nothing without a title", () => {
    const form = {
      ...emptyGroupTaskForm(),
      title: "  Afiş  ",
      description: "  ",
    };
    expect(groupTaskInput(form, unit, "2026-12-07")).toEqual({
      scope: IskurGroupTaskScope.Unit,
      targetId: "unit1",
      weekStart: "2026-12-07",
      title: "Afiş",
      kind: IskurTaskKind.TeamTask,
      estimatedMinutes: ISKUR_TASK_DEFAULT_MINUTES,
      dueDate: null,
      needsOutput: false,
      description: null,
    });
    expect(
      groupTaskInput({ ...form, title: " " }, unit, "2026-12-07"),
    ).toBeNull();
  });

  it("steps the guide in half hours and starts it again from the default", () => {
    expect(stepGroupEstimate(null, 1)).toBe(ISKUR_TASK_DEFAULT_MINUTES);
    expect(stepGroupEstimate(120, 1)).toBe(150);
    expect(stepGroupEstimate(60, -1)).toBe(60);
  });

  it("keeps the due date within the week", () => {
    expect(groupTaskDueRange("2026-12-07")).toEqual({
      min: "2026-12-07",
      max: "2026-12-13",
    });
  });

  it("counts the teams that marked a task done", () => {
    expect(groupTaskProgress(createIskurGroupTask())).toEqual({
      done: 1,
      total: 2,
    });
  });
});
