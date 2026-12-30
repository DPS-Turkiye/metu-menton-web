import { describe, expect, it } from "vitest";

import type { IskurOnboardingForm } from "@/interfaces/iskur-onboarding";
import { IskurTaskStatus } from "@/interfaces/iskur-tasks";
import {
  IskurReportFrequency,
  IskurWeekDecision,
  IskurWeekStatus,
  type IskurWeek,
} from "@/interfaces/iskur-weeks";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import {
  missingLogDays,
  plannedDays,
  todayTodos,
  todoHref,
} from "@/lib/iskur-today";
import { IskurTodoKind } from "@/types/iskur-weeks";
import { completeForm } from "@test/fixtures/iskur-onboarding";
import {
  createIskurWeek,
  createIskurWorkDay,
} from "@test/fixtures/iskur-weeks";
import { receivedPeerRequest } from "@test/fixtures/peer-mentoring";

/** Mert works Mon 4 h, Tue 3.5 h, Wed and Thu 7.5 h; the form went in before the week began. */
const FORM = completeForm({ submittedAt: "2026-11-13T12:00:00Z" });
const FRIDAY = "2026-11-20";

function sentBack(overrides: Partial<IskurWeek> = {}): IskurWeek {
  return createIskurWeek({
    weekStart: "2026-11-09",
    status: IskurWeekStatus.RevisionRequested,
    decision: {
      decision: IskurWeekDecision.Revision,
      reason: "Salı'nın çıktısını ekle.",
      timeMatchesWork: true,
      effortDocumented: false,
      outputsSufficient: false,
      decidedAt: "2026-11-16T08:00:00Z",
      decidedBy: { userId: "leader-1", fullName: "Zeynep Kaya" },
    },
    ...overrides,
  });
}

describe("plannedDays", () => {
  it("reads the work days and their minutes from the sent form", () => {
    expect(plannedDays("2026-11-16", FORM)).toEqual([
      { date: "2026-11-16", minutes: 240 },
      { date: "2026-11-17", minutes: 210 },
      { date: "2026-11-18", minutes: 450 },
      { date: "2026-11-19", minutes: 450 },
    ]);
  });

  it("has no days while the form is a draft or missing", () => {
    expect(
      plannedDays("2026-11-16", completeForm({ submittedAt: null })),
    ).toEqual([]);
    expect(plannedDays("2026-11-16", null)).toEqual([]);
  });
});

describe("missingLogDays", () => {
  it("lists the past work days with no line, not the logged day or today", () => {
    // The fixture week has a line on Tuesday the 17th, and mentoring on it.
    expect(
      missingLogDays(createIskurWeek(), FORM, "2026-11-19").map(
        (day) => day.date,
      ),
    ).toEqual(["2026-11-16", "2026-11-18"]);
  });

  it("leaves out a day with peer mentoring, whose time reaches the log by itself", () => {
    const week = createIskurWeek({ entries: [] });
    // Mentoring on Tuesday the 17th; no line on any day.
    expect(missingLogDays(week, FORM, FRIDAY).map((day) => day.date)).toEqual([
      "2026-11-16",
      "2026-11-18",
      "2026-11-19",
    ]);
  });

  it("leaves out the days before the form was sent", () => {
    const lateForm = completeForm({ submittedAt: "2026-11-18T06:00:00Z" });
    expect(missingLogDays(createIskurWeek(), lateForm, FRIDAY)).toEqual([
      { date: "2026-11-18", minutes: 450 },
      { date: "2026-11-19", minutes: 450 },
    ]);
  });

  it("asks for nothing once the week cannot change, or without a sent form", () => {
    const sent = createIskurWeek({
      status: IskurWeekStatus.Submitted,
      editable: false,
    });
    expect(missingLogDays(sent, FORM, FRIDAY)).toEqual([]);
    expect(missingLogDays(createIskurWeek(), null, FRIDAY)).toEqual([]);
  });
});

describe("todayTodos", () => {
  it("orders reports, a sent-back week, new requests, missing days, the week to send, tasks and support", () => {
    const todos = todayTodos({
      week: createIskurWeek({ needsSupportActivity: true }),
      previousWeek: sentBack(),
      form: FORM,
      requests: [
        receivedPeerRequest("r1", "Zeynep Koç"),
        receivedPeerRequest(
          "r2",
          "Can Tekin",
          MentorshipRequestStatus.MoreInfoRequested,
        ),
        receivedPeerRequest(
          "r3",
          "Ayşe Yılmaz",
          MentorshipRequestStatus.Accepted,
        ),
      ],
      today: FRIDAY,
    });
    expect(todos).toEqual([
      { kind: IskurTodoKind.Reports, count: 1 },
      {
        kind: IskurTodoKind.Revision,
        weekStart: "2026-11-09",
        previous: true,
        reason: "Salı'nın çıktısını ekle.",
      },
      {
        kind: IskurTodoKind.Request,
        requestId: "r1",
        menteeName: "Zeynep Koç",
        category: PeerTopicCategory.CareerInternship,
        createdAt: "2026-11-18T09:30:00Z",
      },
      {
        kind: IskurTodoKind.MissingDay,
        weekStart: "2026-11-16",
        date: "2026-11-16",
        plannedMinutes: 240,
      },
      {
        kind: IskurTodoKind.MissingDay,
        weekStart: "2026-11-16",
        date: "2026-11-18",
        plannedMinutes: 450,
      },
      {
        kind: IskurTodoKind.MissingDay,
        weekStart: "2026-11-16",
        date: "2026-11-19",
        plannedMinutes: 450,
      },
      { kind: IskurTodoKind.FridaySubmit, weekStart: "2026-11-16" },
      {
        kind: IskurTodoKind.Task,
        taskId: "task-1",
        title: "Sponsor listesi: 10 firma",
        dueDate: "2026-11-20",
        needsOutput: true,
      },
      { kind: IskurTodoKind.Support },
    ]);
  });

  describe("a task closed with a time but with no line in the log", () => {
    const closed = (
      status: IskurTaskStatus,
      actualMinutes: number | null,
      overrides: Partial<IskurWeek> = {},
    ) =>
      createIskurWeek({
        entries: [],
        tasks: createIskurWeek().tasks.map((task) => ({
          ...task,
          status,
          actualMinutes,
        })),
        ...overrides,
      });
    const unlogged = (week: IskurWeek, previousWeek: IskurWeek | null = null) =>
      todayTodos({
        week,
        previousWeek,
        form: null,
        requests: [],
        today: "2026-11-18",
      }).filter((todo) => todo.kind === IskurTodoKind.UnloggedTask);
    const row = {
      kind: IskurTodoKind.UnloggedTask,
      taskId: "task-1",
      title: "Sponsor listesi: 10 firma",
      minutes: 100,
      weekStart: "2026-11-16",
      day: null,
    };
    const noTasks = { tasks: [] };
    const lastWeek = closed(IskurTaskStatus.Done, 100, {
      weekStart: "2026-11-09",
      tasks: createIskurWeek().tasks.map((task) => ({
        ...task,
        status: IskurTaskStatus.Done,
        actualMinutes: 100,
        dueDate: "2026-11-12",
      })),
    });

    it("is asked for once it is done or handed over, this week and last", () => {
      expect(unlogged(closed(IskurTaskStatus.Done, 100))).toEqual([row]);
      expect(unlogged(closed(IskurTaskStatus.HandedOver, 100))).toEqual([row]);
      expect(
        unlogged(createIskurWeek({ entries: [], ...noTasks }), lastWeek),
      ).toEqual([{ ...row, weekStart: "2026-11-09", day: "2026-11-12" }]);
    });

    it("is not asked for while open, without a time, or in a week that is locked", () => {
      expect(unlogged(closed(IskurTaskStatus.Open, 100))).toEqual([]);
      expect(unlogged(closed(IskurTaskStatus.HandedOver, null))).toEqual([]);
      expect(
        unlogged(closed(IskurTaskStatus.Done, 100, { editable: false })),
      ).toEqual([]);
    });

    it("never opens on a day already sent for approval", () => {
      const daily = (dates: string[]): Partial<IskurWeek> => ({
        frequency: IskurReportFrequency.Daily,
        days: dates.map((date) =>
          createIskurWorkDay({
            date,
            status: IskurWeekStatus.Submitted,
            editable: false,
            canSubmit: false,
          }),
        ),
      });
      expect(
        unlogged(closed(IskurTaskStatus.Done, 100, daily(["2026-11-18"]))),
      ).toEqual([]);
      expect(
        unlogged(closed(IskurTaskStatus.Done, 100, daily(["2026-11-17"]))),
      ).toEqual([row]);
      expect(
        unlogged(createIskurWeek({ entries: [], ...noTasks }), {
          ...lastWeek,
          ...daily(["2026-11-12", "2026-11-09"]),
        }),
      ).toEqual([{ ...row, weekStart: "2026-11-09", day: "2026-11-10" }]);
    });

    it("is not asked for when either week has a line on it", () => {
      const { entries } = createIskurWeek();
      expect(unlogged(closed(IskurTaskStatus.Done, 100, { entries }))).toEqual(
        [],
      );
      expect(
        unlogged(
          closed(IskurTaskStatus.Done, 100),
          createIskurWeek({ weekStart: "2026-11-09", entries, ...noTasks }),
        ),
      ).toEqual([]);
    });
  });

  it("asks to send this week only from the last work day, Friday without a schedule", () => {
    const kinds = (today: string, form: IskurOnboardingForm | null = FORM) =>
      todayTodos({
        week: createIskurWeek(),
        previousWeek: null,
        form,
        requests: [],
        today,
      }).map((todo) => todo.kind);
    expect(kinds("2026-11-18")).not.toContain(IskurTodoKind.Submit);
    expect(kinds("2026-11-19")).toContain(IskurTodoKind.Submit);
    expect(kinds("2026-11-19", null)).not.toContain(IskurTodoKind.Submit);
    // Friday itself gets the Friday prompt instead; Saturday falls back to the plain one.
    expect(kinds("2026-11-21", null)).toContain(IskurTodoKind.Submit);
  });

  it("asks on Friday to send this week's summary to the leader while it is unsent, even before it has lines", () => {
    const friday = (week: IskurWeek, today = FRIDAY) =>
      todayTodos({
        week,
        previousWeek: null,
        form: FORM,
        requests: [],
        today,
      }).filter(
        (todo) =>
          todo.kind === IskurTodoKind.FridaySubmit ||
          todo.kind === IskurTodoKind.Submit,
      );
    expect(friday(createIskurWeek())).toEqual([
      { kind: IskurTodoKind.FridaySubmit, weekStart: "2026-11-16" },
    ]);
    expect(friday(createIskurWeek({ entries: [], canSubmit: false }))).toEqual([
      { kind: IskurTodoKind.FridaySubmit, weekStart: "2026-11-16" },
    ]);
  });

  it("does not ask on Friday once the week is sent, nor on another day", () => {
    const fridayPrompt = (week: IskurWeek, today: string) =>
      todayTodos({
        week,
        previousWeek: null,
        form: FORM,
        requests: [],
        today,
      }).some((todo) => todo.kind === IskurTodoKind.FridaySubmit);
    const sent = createIskurWeek({
      status: IskurWeekStatus.Submitted,
      editable: false,
      canSubmit: false,
    });
    expect(fridayPrompt(sent, FRIDAY)).toBe(false);
    expect(fridayPrompt(sentBack({ weekStart: "2026-11-16" }), FRIDAY)).toBe(
      false,
    );
    expect(fridayPrompt(createIskurWeek(), "2026-11-19")).toBe(false);
    expect(fridayPrompt(createIskurWeek(), "2026-11-21")).toBe(false);
  });

  it("asks to send last week at once, and says nothing about a week already sent", () => {
    const unsent = createIskurWeek({ weekStart: "2026-11-09" });
    const sent = createIskurWeek({
      weekStart: "2026-11-09",
      status: IskurWeekStatus.Submitted,
      editable: false,
      canSubmit: false,
    });
    const empty = createIskurWeek({
      weekStart: "2026-11-09",
      canSubmit: false,
    });
    const weekTodos = (previousWeek: IskurWeek) =>
      todayTodos({
        week: createIskurWeek(),
        previousWeek,
        form: FORM,
        requests: [],
        today: "2026-11-16",
      }).filter(
        (todo) =>
          todo.kind === IskurTodoKind.Submit ||
          todo.kind === IskurTodoKind.Revision,
      );
    expect(weekTodos(unsent)).toEqual([
      { kind: IskurTodoKind.Submit, weekStart: "2026-11-09", previous: true },
    ]);
    expect(weekTodos(sent)).toEqual([]);
    expect(weekTodos(empty)).toEqual([]);
  });

  it("flags this week when the leader sent it back, with no reason when none was given", () => {
    const week = sentBack({ weekStart: "2026-11-16", decision: null });
    expect(
      todayTodos({
        week,
        previousWeek: null,
        form: FORM,
        requests: [],
        today: "2026-11-17",
      }).find((todo) => todo.kind === IskurTodoKind.Revision),
    ).toEqual({
      kind: IskurTodoKind.Revision,
      weekStart: "2026-11-16",
      previous: false,
      reason: null,
    });
  });
});

describe("todoHref", () => {
  it("leads each to-do to where it is done", () => {
    expect(todoHref({ kind: IskurTodoKind.Reports, count: 1 })).toBe(
      "/student/peer-mentoring?as=MENTOR&tab=report",
    );
    expect(
      todoHref({
        kind: IskurTodoKind.Request,
        requestId: "r1",
        menteeName: "Zeynep Koç",
        category: PeerTopicCategory.CareerInternship,
        createdAt: "2026-11-18T09:30:00Z",
      }),
    ).toBe("/student/peer-mentoring?as=MENTOR");
    expect(
      todoHref({
        kind: IskurTodoKind.MissingDay,
        weekStart: "2026-11-16",
        date: "2026-11-18",
        plannedMinutes: 450,
      }),
    ).toBe("/student/work-log?view=daily&week=2026-11-16&day=2026-11-18");
    expect(
      todoHref({
        kind: IskurTodoKind.UnloggedTask,
        taskId: "task-1",
        title: "Sponsor listesi",
        minutes: 100,
        weekStart: "2026-11-16",
        day: null,
      }),
    ).toBe("/student/work-log?view=daily&week=2026-11-16");
    expect(
      todoHref({
        kind: IskurTodoKind.UnloggedTask,
        taskId: "task-1",
        title: "Sponsor listesi",
        minutes: 100,
        weekStart: "2026-11-09",
        day: "2026-11-12",
      }),
    ).toBe("/student/work-log?view=daily&week=2026-11-09&day=2026-11-12");
    expect(
      todoHref({
        kind: IskurTodoKind.Revision,
        weekStart: "2026-11-09",
        previous: true,
        reason: null,
      }),
    ).toBe("/student/work-log?view=weekly&week=2026-11-09");
    expect(
      todoHref({
        kind: IskurTodoKind.Submit,
        weekStart: "2026-11-16",
        previous: false,
      }),
    ).toBe("/student/work-log?view=weekly&week=2026-11-16");
    expect(
      todoHref({
        kind: IskurTodoKind.Task,
        taskId: "task-1",
        title: "Sponsor listesi",
        dueDate: FRIDAY,
        needsOutput: false,
      }),
    ).toBe("/student/team/tasks/task-1");
    expect(todoHref({ kind: IskurTodoKind.Support })).toBeNull();
  });
});

describe("todayTodos where days are sent", () => {
  const days = [
    createIskurWorkDay({ date: "2026-11-16", missed: true }),
    createIskurWorkDay({
      date: "2026-11-17",
      status: IskurWeekStatus.RevisionRequested,
      decision: {
        decision: IskurWeekDecision.Revision,
        reason: "Çıktıyı ekle.",
        timeMatchesWork: true,
        effortDocumented: false,
        outputsSufficient: false,
        decidedAt: "2026-11-18T08:00:00Z",
        decidedBy: null,
      },
    }),
    createIskurWorkDay({ date: "2026-11-18", missed: true }),
    // Today's work is not late.
    createIskurWorkDay({ date: FRIDAY }),
  ];
  const kinds = [
    IskurTodoKind.DayRevision,
    IskurTodoKind.UnsentDays,
    IskurTodoKind.Revision,
    IskurTodoKind.Submit,
    IskurTodoKind.FridaySubmit,
  ];
  const sendTodos = (week: IskurWeek) =>
    todayTodos({
      week,
      previousWeek: null,
      form: null,
      requests: [],
      today: FRIDAY,
    }).filter((todo) => kinds.includes(todo.kind));

  it("asks a daily program for the days, never for the week, even on a Friday", () => {
    const todos = sendTodos(
      createIskurWeek({
        frequency: IskurReportFrequency.Daily,
        canSubmit: false,
        days,
      }),
    );
    expect(todos).toEqual([
      {
        kind: IskurTodoKind.DayRevision,
        weekStart: "2026-11-16",
        date: "2026-11-17",
        reason: "Çıktıyı ekle.",
      },
      {
        kind: IskurTodoKind.UnsentDays,
        weekStart: "2026-11-16",
        dates: ["2026-11-16", "2026-11-18"],
      },
    ]);
    expect(todos.map(todoHref)).toEqual([
      "/student/work-log?view=daily&week=2026-11-16&day=2026-11-17",
      "/student/work-log?view=daily&week=2026-11-16&day=2026-11-16",
    ]);
  });

  it("asks for both the missed days and the week when both are sent", () => {
    const week = createIskurWeek({
      frequency: IskurReportFrequency.Both,
      days: days.filter((day) => day.status == null),
    });
    expect(sendTodos(week).map((todo) => todo.kind)).toEqual([
      IskurTodoKind.UnsentDays,
      IskurTodoKind.FridaySubmit,
    ]);
  });

  it("drops the missed days once the week is sent and they can no longer go", () => {
    const week = createIskurWeek({
      frequency: IskurReportFrequency.Both,
      status: IskurWeekStatus.Submitted,
      editable: false,
      canSubmit: false,
      days: [
        createIskurWorkDay({
          date: "2026-11-16",
          missed: true,
          editable: false,
          canSubmit: false,
        }),
      ],
    });
    expect(sendTodos(week)).toEqual([]);
  });
});
