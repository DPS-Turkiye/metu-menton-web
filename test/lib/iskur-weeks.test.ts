import { describe, expect, it } from "vitest";

import { IskurTaskStatus } from "@/interfaces/iskur-tasks";
import {
  IskurReportFrequency,
  IskurWeekDecision,
  IskurWeekStatus,
  IskurWorkEntryKind,
} from "@/interfaces/iskur-weeks";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import {
  dayMentoringMinutes,
  dayMinutes,
  dayStanding,
  decisionInput,
  emptyDecisionForm,
  entriesInput,
  entryDrafts,
  isDayLocked,
  iskurFallbackQueueHref,
  iskurFallbackWeekHref,
  iskurLeaderWeekHref,
  iskurWeekDays,
  iskurWeekLabel,
  iskurWorkLogHref,
  overflowingDays,
  percentOf,
  teamDraft,
  todoKey,
  weekTodos,
} from "@/lib/iskur-weeks";
import {
  IskurDayStanding,
  IskurTodoKind,
  type IskurEntryDraft,
} from "@/types/iskur-weeks";
import {
  ACTIVITY_ID,
  createIskurWeek,
  createIskurWorkDay,
  createIskurWorkEntry,
} from "@test/fixtures/iskur-weeks";

describe("İŞKUR week helpers", () => {
  it("runs a week from Monday to Sunday, across a month too", () => {
    expect(iskurWeekDays("2026-11-30")).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(iskurWeekLabel("2026-11-23", "tr")).toBe("23–29 Kasım 2026");
  });

  it("links the work log, the review and the coordinators' queue", () => {
    expect(iskurWorkLogHref("2026-11-16")).toBe(
      "/student/work-log?view=daily&week=2026-11-16",
    );
    expect(iskurWorkLogHref("2026-11-16", true)).toContain("view=weekly");
    expect(iskurWorkLogHref("2026-11-16", false, "2026-11-18")).toBe(
      "/student/work-log?view=daily&week=2026-11-16&day=2026-11-18",
    );
    expect(iskurLeaderWeekHref("w/1")).toBe("/student/team/weeks/w%2F1");
    expect(iskurFallbackWeekHref("p/1", "w/1")).toBe(
      "/coordinator/programs/p%2F1/iskur/weeks/w%2F1",
    );
    expect(iskurFallbackQueueHref("p1")).toBe(
      "/coordinator/programs/p1/iskur/weeks",
    );
  });

  it("measures logged time against a target", () => {
    expect(percentOf(180, 360)).toBe(50);
    expect(percentOf(500, 360)).toBe(100);
    expect(percentOf(100, null)).toBeNull();
    expect(percentOf(100, 0)).toBeNull();
  });

  it("turns entries into drafts and back, dropping free text from support lines", () => {
    const drafts = entryDrafts([
      createIskurWorkEntry(),
      createIskurWorkEntry({
        id: "e2",
        kind: IskurWorkEntryKind.SupportActivity,
        taskId: null,
        supportActivityId: ACTIVITY_ID,
        title: "Açık ofis saati",
        minutes: 60,
        output: null,
      }),
    ]);
    expect(drafts[0]?.minutes).toBe("180");
    expect(drafts[1]?.output).toBe("");
    expect(new Set(drafts.map((draft) => draft.key)).size).toBe(2);
    const withNote = drafts.map((draft) => ({ ...draft, note: "Mentee adı" }));
    expect(entriesInput(withNote)).toEqual([
      {
        date: "2026-11-17",
        kind: IskurWorkEntryKind.Team,
        taskId: "task-1",
        supportActivityId: null,
        title: "Sponsor listesi: 10 firma",
        minutes: 180,
        output: "sponsor-listesi.xlsx",
        note: "Mentee adı",
      },
      {
        date: "2026-11-17",
        kind: IskurWorkEntryKind.SupportActivity,
        taskId: null,
        supportActivityId: ACTIVITY_ID,
        title: null,
        minutes: 60,
        output: null,
        note: null,
      },
    ]);
  });

  it("refuses a line without a title or minutes, and a day over 7.5 hours", () => {
    const blank = teamDraft("2026-11-17", null);
    expect(entriesInput([{ ...blank, minutes: "60" }])).toBeNull();
    expect(entriesInput([{ ...blank, title: "Plan", minutes: "" }])).toBeNull();
    const onTask = teamDraft("2026-11-17", {
      id: "task-1",
      title: "Afiş",
      estimatedMinutes: 120,
      actualMinutes: null,
    });
    expect(onTask.minutes).toBe("120");
    expect(entriesInput([{ ...onTask, title: "" }])?.[0]?.title).toBeNull();
    const long = [
      { ...onTask, minutes: "300" },
      { ...teamDraft("2026-11-17", null), title: "Toplantı", minutes: "200" },
    ];
    expect(dayMinutes(long, "2026-11-17")).toBe(500);
    expect(overflowingDays(long)).toEqual(["2026-11-17"]);
    expect(entriesInput(long)).toBeNull();
  });

  it("starts a task's line with what is left of the time entered on the task, one work day at most", () => {
    const task = {
      id: "task-1",
      title: "Afiş",
      estimatedMinutes: 120,
      actualMinutes: 600,
    };
    const first = teamDraft("2026-11-17", task);
    expect(first.minutes).toBe("450");
    const second = teamDraft("2026-11-18", task, [first]);
    expect(second.minutes).toBe("150");
    expect(teamDraft("2026-11-19", task, [first, second]).minutes).toBe("");
    // Another task's line, or one still being typed, takes nothing off.
    const others = [
      { ...first, taskId: "task-2" },
      { ...first, minutes: "" },
    ];
    expect(
      teamDraft("2026-11-19", { ...task, actualMinutes: 100 }, others).minutes,
    ).toBe("100");
  });

  it("spreads a long task's estimate over days before its time is entered", () => {
    const task = {
      id: "task-1",
      title: "Rehber",
      estimatedMinutes: 990,
      actualMinutes: null,
    };
    const lines: IskurEntryDraft[] = [];
    for (const day of ["16", "17", "18", "19"]) {
      lines.push(teamDraft(`2026-11-${day}`, task, lines));
    }
    expect(lines.map((line) => line.minutes)).toEqual(["450", "450", "90", ""]);
    expect(entriesInput(lines.slice(0, 3))).not.toBeNull();
  });

  it("lists the week's to-dos: reports first, then open tasks, then the support prompt", () => {
    const week = createIskurWeek({ needsSupportActivity: true });
    expect(weekTodos(week)).toEqual([
      { kind: IskurTodoKind.Reports, count: 1 },
      {
        kind: IskurTodoKind.Task,
        taskId: "task-1",
        title: "Sponsor listesi: 10 firma",
        dueDate: "2026-11-20",
        needsOutput: true,
      },
      { kind: IskurTodoKind.Support },
    ]);
    const done = createIskurWeek({
      mentoring: { ...week.mentoring, reportsSubmitted: 2 },
      tasks: week.tasks.map((task) => ({
        ...task,
        status: IskurTaskStatus.Done,
      })),
    });
    expect(weekTodos(done)).toEqual([]);
  });

  it("keys each to-do by what it is about", () => {
    expect(todoKey({ kind: IskurTodoKind.Reports, count: 2 })).toBe("reports");
    expect(todoKey({ kind: IskurTodoKind.Support })).toBe("support");
    expect(
      todoKey({
        kind: IskurTodoKind.Task,
        taskId: "t1",
        title: "Sponsor listesi",
        dueDate: "2026-11-20",
        needsOutput: false,
      }),
    ).toBe("task-t1");
    expect(
      todoKey({
        kind: IskurTodoKind.Request,
        requestId: "r1",
        menteeName: "Zeynep Koç",
        category: PeerTopicCategory.CareerInternship,
        createdAt: "2026-11-18T09:30:00Z",
      }),
    ).toBe("request-r1");
    expect(
      todoKey({
        kind: IskurTodoKind.MissingDay,
        weekStart: "2026-11-16",
        date: "2026-11-18",
        plannedMinutes: 450,
      }),
    ).toBe("missingDay-2026-11-18");
    expect(
      todoKey({
        kind: IskurTodoKind.UnloggedTask,
        taskId: "t1",
        title: "Sponsor listesi",
        minutes: 100,
        weekStart: "2026-11-16",
        day: null,
      }),
    ).toBe("unloggedTask-t1");
    expect(
      todoKey({
        kind: IskurTodoKind.Submit,
        weekStart: "2026-11-09",
        previous: true,
      }),
    ).toBe("submit-2026-11-09");
    expect(
      todoKey({ kind: IskurTodoKind.FridaySubmit, weekStart: "2026-11-16" }),
    ).toBe("fridaySubmit-2026-11-16");
  });

  it("reads a day's peer mentoring from the week, zero on a day it does not have", () => {
    const week = createIskurWeek();
    expect(dayMentoringMinutes(week, "2026-11-17")).toBe(160);
    expect(dayMentoringMinutes(week, "2026-11-16")).toBe(0);
    expect(dayMentoringMinutes(week, "2026-11-23")).toBe(0);
  });

  it("needs a decision, and a reason unless approving", () => {
    expect(decisionInput(emptyDecisionForm())).toBeNull();
    const revision = {
      ...emptyDecisionForm(),
      decision: IskurWeekDecision.Revision,
    };
    expect(decisionInput(revision)).toBeNull();
    expect(decisionInput({ ...revision, reason: " Eksik " })?.reason).toBe(
      "Eksik",
    );
    expect(
      decisionInput({
        ...emptyDecisionForm(),
        decision: IskurWeekDecision.Approve,
        timeMatchesWork: true,
      }),
    ).toEqual({
      decision: IskurWeekDecision.Approve,
      timeMatchesWork: true,
      effortDocumented: false,
      outputsSufficient: false,
      reason: null,
    });
  });
});

describe("days sent on their own", () => {
  it.each([
    [null, false, IskurDayStanding.NotSent],
    [null, true, IskurDayStanding.Missed],
    [IskurWeekStatus.Submitted, false, IskurDayStanding.Waiting],
    [IskurWeekStatus.Approved, false, IskurDayStanding.Approved],
    [
      IskurWeekStatus.RevisionRequested,
      false,
      IskurDayStanding.RevisionRequested,
    ],
    [IskurWeekStatus.Rejected, false, IskurDayStanding.Rejected],
  ])(
    "reads a daily program's %s day (missed: %s) as %s",
    (status, missed, standing) => {
      expect(dayStanding({ status, missed }, IskurReportFrequency.Daily)).toBe(
        standing,
      );
    },
  );

  it("shows a sent day as sent, not waiting, when only the week is approved", () => {
    expect(
      dayStanding(
        { status: IskurWeekStatus.Submitted, missed: false },
        IskurReportFrequency.Both,
      ),
    ).toBe(IskurDayStanding.Sent);
  });

  it("locks a sent day only once it can no longer change", () => {
    const status = IskurWeekStatus.Submitted;
    const week = createIskurWeek({
      days: [
        createIskurWorkDay({ date: "2026-11-16", status, editable: false }),
        createIskurWorkDay({ date: "2026-11-17", status, editable: true }),
        // A day that has not come yet is not editable either, but nothing was sent.
        createIskurWorkDay({ date: "2026-11-20", editable: false }),
      ],
    });
    expect(
      iskurWeekDays("2026-11-16").filter((day) => isDayLocked(week, day)),
    ).toEqual(["2026-11-16"]);
  });
});
