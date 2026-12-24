import { describe, expect, it } from "vitest";

import { IskurGroupTaskScope } from "@/interfaces/iskur-group-tasks";
import { IskurTaskKind } from "@/interfaces/iskur-tasks";
import {
  editGroupTaskForm,
  emptyGroupTaskForm,
  groupTaskAssignForm,
  groupTaskDoneInput,
  groupTaskDueRange,
  groupTaskInput,
  groupTaskProgress,
  groupTaskTarget,
  leaderCanActOn,
  stepGroupEstimate,
} from "@/lib/iskur-group-tasks";
import { emptyAssignForm, ISKUR_TASK_DEFAULT_MINUTES } from "@/lib/iskur-tasks";
import {
  createIskurGroupTask,
  createIskurTeamGroupTask,
  GROUP_TASK_ID,
} from "@test/fixtures/iskur-group-tasks";
import { createIskurTeamTasks, MEMBER_ID } from "@test/fixtures/iskur-tasks";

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
      estimateText: null,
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

  it("fills the leader's form from the coordinator's task for the default person", () => {
    const base = emptyAssignForm(createIskurTeamTasks(), "2026-12-08");
    expect(
      groupTaskAssignForm(
        base,
        createIskurTeamGroupTask(),
        "2026-12-07",
        "2026-12-08",
      ),
    ).toEqual({
      title: "Bilim Sohbetleri afişleri",
      kind: IskurTaskKind.Event,
      assigneeId: MEMBER_ID,
      estimatedMinutes: 120,
      estimateText: null,
      dueDate: "2026-12-11",
      needsOutput: true,
      description: "A3 afiş için iki öneri",
      groupTask: { id: GROUP_TASK_ID, title: "Bilim Sohbetleri afişleri" },
    });
    // No guide and no date: the form's own two hours, and the week's Monday, which is already past here, so today.
    const bare = groupTaskAssignForm(
      base,
      createIskurTeamGroupTask({
        estimatedMinutes: null,
        dueDate: null,
        description: null,
      }),
      "2026-12-07",
      "2026-12-08",
    );
    expect(bare).toMatchObject({
      estimatedMinutes: ISKUR_TASK_DEFAULT_MINUTES,
      estimateText: null,
      dueDate: "2026-12-08",
      description: "",
    });
    expect(
      groupTaskAssignForm(
        base,
        createIskurTeamGroupTask(),
        "2026-12-07",
        "2026-12-12",
      ).dueDate,
    ).toBe("2026-12-12");
    // A week not started yet: its Monday, not today.
    expect(
      groupTaskAssignForm(
        base,
        createIskurTeamGroupTask({ dueDate: null }),
        "2026-12-14",
        "2026-12-08",
      ).dueDate,
    ).toBe("2026-12-14");
  });

  it("lets a leader act on this week and last week only", () => {
    expect(leaderCanActOn("2026-12-07", "2026-12-07")).toBe(true);
    expect(leaderCanActOn("2026-11-30", "2026-12-07")).toBe(true);
    expect(leaderCanActOn("2026-12-14", "2026-12-07")).toBe(false);
    expect(leaderCanActOn("2026-11-23", "2026-12-07")).toBe(false);
  });

  it("sends done with an output only when there is one, and asks for one when the task does", () => {
    expect(
      groupTaskDoneInput({ outputLink: " ", outputNote: "" }, false),
    ).toEqual({
      outputLink: null,
      outputNote: null,
    });
    expect(
      groupTaskDoneInput({ outputLink: "", outputNote: "  " }, true),
    ).toBeNull();
    expect(
      groupTaskDoneInput(
        { outputLink: " https://example.test/a ", outputNote: " ok " },
        true,
      ),
    ).toEqual({ outputLink: "https://example.test/a", outputNote: "ok" });
    expect(
      groupTaskDoneInput(
        { outputLink: "javascript:alert(1)", outputNote: "ok" },
        false,
      ),
    ).toBeNull();
    expect(
      groupTaskDoneInput(
        { outputLink: "http://example.test", outputNote: "" },
        false,
      ),
    ).toBeNull();
  });
});
