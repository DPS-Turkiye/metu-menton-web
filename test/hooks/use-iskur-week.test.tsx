import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  iskurWeekQueryKey,
  useIskurThisWeek,
  useIskurWorkLog,
} from "@/hooks/use-iskur-week";
import {
  IskurReportFrequency,
  IskurWeekDecision,
  IskurWeekStatus,
  IskurWorkEntryKind,
} from "@/interfaces/iskur-weeks";
import { PeerMentorGateState } from "@/interfaces/peer-mentoring";
import { ClientApiError } from "@/lib/client/api";
import { getIskurOnboarding } from "@/lib/client/iskur-onboarding";
import {
  addIskurSupportEntry,
  getIskurWeek,
  objectToIskurDay,
  objectToIskurWeek,
  saveIskurWeekEntries,
  submitIskurDay,
  submitIskurWeek,
} from "@/lib/client/iskur-weeks";
import {
  getPeerMentorProfile,
  getReceivedPeerRequests,
} from "@/lib/client/peer-mentoring";
import { IskurTodoKind } from "@/types/iskur-weeks";
import { PeerReportView } from "@/types/peer-reports";
import {
  completeForm,
  emptyForm,
  onboarding,
} from "@test/fixtures/iskur-onboarding";
import {
  ACTIVITY_ID,
  createIskurWeek,
  createIskurWorkDay,
  createIskurWorkEntry,
} from "@test/fixtures/iskur-weeks";
import {
  peerMentorProfileFixture,
  receivedPeerRequest,
} from "@test/fixtures/peer-mentoring";
import { queryWrapper } from "@test/fixtures/query-wrapper";

const replace = vi.fn();
let search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-17");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/student/work-log",
  useSearchParams: () => search,
}));
vi.mock("@/lib/client/iskur-weeks", () => ({
  addIskurSupportEntry: vi.fn(),
  getIskurWeek: vi.fn(),
  objectToIskurDay: vi.fn(),
  objectToIskurWeek: vi.fn(),
  saveIskurWeekEntries: vi.fn(),
  submitIskurDay: vi.fn(),
  submitIskurWeek: vi.fn(),
}));
vi.mock("@/lib/client/iskur-onboarding", () => ({
  getIskurOnboarding: vi.fn(),
}));
vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerMentorProfile: vi.fn(),
  getReceivedPeerRequests: vi.fn(),
}));
const gate = { state: PeerMentorGateState.Hidden };
vi.mock("@/hooks/use-peer-mentor-give", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-peer-mentor-give")>()),
  usePeerMentorGate: () => ({
    state: gate.state,
    gateAward: null,
    expired: false,
    isLoading: false,
    sessionBehind: false,
  }),
}));

describe("useIskurThisWeek", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Wednesday of the fixture week; only Date is faked, so waitFor keeps its timers.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-18T09:00:00+03:00"));
    gate.state = PeerMentorGateState.Hidden;
    vi.mocked(getIskurWeek).mockImplementation((weekStart) =>
      weekStart === null
        ? Promise.resolve(createIskurWeek({ needsSupportActivity: true }))
        : Promise.reject(new ClientApiError("x", 404)),
    );
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding(emptyForm()));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lists the to-dos and adds a support activity for today", async () => {
    vi.mocked(addIskurSupportEntry).mockResolvedValue(createIskurWeek());
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurThisWeek(), { wrapper });
    await waitFor(() => expect(result.current.week).not.toBeNull());
    expect(getIskurWeek).toHaveBeenCalledWith(null);
    expect(result.current.todos.map((todo) => todo.kind)).toEqual([
      "reports",
      "task",
      "support",
    ]);
    expect(result.current.hoursOpen).toBe(true);
    act(() => result.current.toggleHours());
    expect(result.current.hoursOpen).toBe(false);

    act(() => result.current.startPicking());
    expect(result.current.activityId).toBe(ACTIVITY_ID);
    act(() => result.current.addSupport());
    await waitFor(() => expect(result.current.picking).toBe(false));
    expect(vi.mocked(addIskurSupportEntry).mock.calls[0]?.[1]).toMatchObject({
      activityId: ACTIVITY_ID,
      minutes: 60,
    });
  });

  it("adds a new request, a work day with no log and last week's unsent log", async () => {
    gate.state = PeerMentorGateState.Earned;
    vi.mocked(getPeerMentorProfile).mockResolvedValue(
      peerMentorProfileFixture(),
    );
    vi.mocked(getReceivedPeerRequests).mockResolvedValue([
      receivedPeerRequest("r1", "Zeynep Koç"),
    ]);
    vi.mocked(getIskurOnboarding).mockResolvedValue(
      onboarding(completeForm({ submittedAt: "2026-11-13T12:00:00Z" })),
    );
    vi.mocked(getIskurWeek).mockImplementation((weekStart) =>
      Promise.resolve(
        weekStart === null
          ? createIskurWeek({ needsSupportActivity: true })
          : createIskurWeek({ weekStart: "2026-11-09" }),
      ),
    );
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurThisWeek(), { wrapper });
    await waitFor(() => expect(result.current.todos).toHaveLength(6));
    expect(getIskurWeek).toHaveBeenCalledWith("2026-11-09");
    expect(result.current.todos.map((todo) => todo.kind)).toEqual([
      IskurTodoKind.Reports,
      IskurTodoKind.Request,
      IskurTodoKind.MissingDay,
      IskurTodoKind.Submit,
      IskurTodoKind.Task,
      IskurTodoKind.Support,
    ]);
  });

  it("hides the card for someone not placed, and asks nothing else", async () => {
    vi.mocked(getIskurWeek).mockRejectedValue(new ClientApiError("x", 404));
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurThisWeek(), { wrapper });
    await waitFor(() => expect(result.current.hidden).toBe(true));
    expect(getIskurOnboarding).not.toHaveBeenCalled();
    expect(getIskurWeek).toHaveBeenCalledTimes(1);
  });
});

describe("useIskurWorkLog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-17");
    vi.mocked(getIskurWeek).mockResolvedValue(createIskurWeek());
  });

  async function renderLoaded() {
    const { wrapper, queryClient } = queryWrapper();
    const view = renderHook(() => useIskurWorkLog(), { wrapper });
    await waitFor(() => expect(view.result.current.week).not.toBeNull());
    return { ...view, queryClient };
  }

  it("reads the week and day from the URL and moves through them", async () => {
    const { result } = await renderLoaded();
    expect(getIskurWeek).toHaveBeenCalledWith("2026-11-16");
    expect(result.current.day).toBe("2026-11-17");
    expect(result.current.dayLines).toHaveLength(1);
    act(() => result.current.setView(PeerReportView.Weekly));
    expect(replace).toHaveBeenLastCalledWith(
      expect.stringContaining("view=weekly"),
      { scroll: false },
    );
    act(() => result.current.previousWeek());
    expect(replace).toHaveBeenLastCalledWith(
      expect.stringContaining("week=2026-11-09"),
      { scroll: false },
    );
    act(() => result.current.selectDay("2026-11-18"));
    expect(replace).toHaveBeenLastCalledWith(
      expect.stringContaining("day=2026-11-18"),
      { scroll: false },
    );
  });

  it("edits the day's lines as a draft and saves them", async () => {
    vi.mocked(saveIskurWeekEntries).mockResolvedValue(createIskurWeek());
    const { result, queryClient } = await renderLoaded();
    queryClient.setQueryData(iskurWeekQueryKey(null), createIskurWeek());
    expect(result.current.canSave).toBe(false);
    act(() => result.current.addTeamLine());
    expect(result.current.dirty).toBe(true);
    // A line with no title or minutes yet cannot be saved.
    expect(result.current.canSave).toBe(false);
    const added = result.current.dayLines[1];
    if (!added) throw new Error("no line");
    act(() =>
      result.current.updateLine(added.key, {
        title: "Ekip toplantısı",
        minutes: "60",
      }),
    );
    act(() => result.current.setPickedActivity(ACTIVITY_ID));
    act(() => result.current.addSupportLine());
    expect(result.current.dayLines.at(-1)?.kind).toBe(
      IskurWorkEntryKind.SupportActivity,
    );
    expect(result.current.dayMinutes).toBe(300);
    expect(result.current.canSave).toBe(true);
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.save());
    await waitFor(() => expect(result.current.dirty).toBe(false));
    expect(vi.mocked(saveIskurWeekEntries).mock.calls[0]?.[1]).toHaveLength(3);
    // The home page's own copy of the week is read again, so its to-dos follow the new lines.
    expect(
      queryClient.getQueryState(iskurWeekQueryKey(null))?.isInvalidated,
    ).toBe(true);
  });

  it("fills a task's line with the time entered on the task, less what is already logged", async () => {
    const saved = createIskurWeek();
    vi.mocked(getIskurWeek).mockResolvedValue({
      ...saved,
      tasks: saved.tasks.map((task) => ({ ...task, actualMinutes: 250 })),
    });
    const { result } = await renderLoaded();
    act(() => result.current.setPickedTask("task-1"));
    act(() => result.current.addTeamLine());
    // The week already has 180 minutes on this task.
    expect(result.current.dayLines[1]?.minutes).toBe("70");
  });

  it("flags a day over 7.5 hours, and can drop a draft", async () => {
    const { result } = await renderLoaded();
    act(() => result.current.setPickedTask("task-1"));
    act(() => result.current.addTeamLine());
    const line = result.current.dayLines[1];
    if (!line) throw new Error("no line");
    act(() => result.current.updateLine(line.key, { minutes: "300" }));
    expect(result.current.overflowing).toEqual(["2026-11-17"]);
    expect(result.current.canSave).toBe(false);
    act(() => result.current.removeLine(line.key));
    expect(result.current.overflowing).toEqual([]);
    act(() => result.current.discard());
    expect(result.current.dirty).toBe(false);
  });

  it("submits, and objects once to a revision", async () => {
    vi.mocked(submitIskurWeek).mockResolvedValue(
      createIskurWeek({ status: IskurWeekStatus.Submitted, editable: false }),
    );
    const { result } = await renderLoaded();
    expect(result.current.canSubmit).toBe(true);
    act(() => result.current.submit());
    await waitFor(() =>
      expect(submitIskurWeek).toHaveBeenCalledWith("2026-11-16"),
    );

    vi.mocked(getIskurWeek).mockResolvedValue(
      createIskurWeek({
        status: IskurWeekStatus.RevisionRequested,
        decision: {
          decision: IskurWeekDecision.Revision,
          reason: "Çıktı eksik",
          timeMatchesWork: true,
          effortDocumented: false,
          outputsSufficient: false,
          decidedAt: "2026-11-21T10:00:00Z",
          decidedBy: null,
        },
      }),
    );
    vi.mocked(objectToIskurWeek).mockResolvedValue(createIskurWeek());
    const second = await renderLoaded();
    await waitFor(() =>
      expect(second.result.current.week?.decision).not.toBeNull(),
    );
    expect(second.result.current.canObject).toBe(false);
    act(() => second.result.current.setObjection("Bağlantıyı notta paylaştım"));
    expect(second.result.current.canObject).toBe(true);
    act(() => second.result.current.object());
    await waitFor(() =>
      expect(objectToIskurWeek).toHaveBeenCalledWith(
        "2026-11-16",
        "Bağlantıyı notta paylaştım",
      ),
    );
  });
});

describe("useIskurWorkLog in a daily program", () => {
  const rejected = {
    decision: IskurWeekDecision.Reject,
    reason: "Süre tutarsız",
    timeMatchesWork: false,
    effortDocumented: true,
    outputsSufficient: true,
    decidedAt: "2026-11-18T10:00:00Z",
    decidedBy: null,
  };
  const daily = createIskurWeek({
    frequency: IskurReportFrequency.Daily,
    canSubmit: false,
    entries: [
      createIskurWorkEntry({ id: "monday", date: "2026-11-16" }),
      createIskurWorkEntry(),
    ],
    days: [
      createIskurWorkDay({
        date: "2026-11-16",
        status: IskurWeekStatus.Rejected,
        editable: false,
        canSubmit: false,
        decision: rejected,
      }),
      createIskurWorkDay(),
    ],
  });

  async function renderDay(day: string) {
    search = new URLSearchParams(`view=daily&week=2026-11-16&day=${day}`);
    const { wrapper } = queryWrapper();
    const view = renderHook(() => useIskurWorkLog(), { wrapper });
    await waitFor(() => expect(view.result.current.week).not.toBeNull());
    return view.result;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurWeek).mockResolvedValue(daily);
  });

  it("saves the open days' lines only, then sends the day", async () => {
    vi.mocked(saveIskurWeekEntries).mockResolvedValue(daily);
    vi.mocked(submitIskurDay).mockResolvedValue(daily);
    const result = await renderDay("2026-11-17");
    expect(result.current.canSubmitDay).toBe(true);
    const line = result.current.dayLines[0];
    if (!line) throw new Error("no line");
    act(() => result.current.updateLine(line.key, { minutes: "90" }));
    // An unsaved change would not be in what the reviewer gets.
    expect(result.current.canSubmitDay).toBe(false);
    act(() => result.current.save());
    await waitFor(() => expect(result.current.dirty).toBe(false));
    const sent = vi.mocked(saveIskurWeekEntries).mock.calls[0]?.[1];
    expect(sent?.map(({ date, minutes }) => [date, minutes])).toEqual([
      ["2026-11-17", 90],
    ]);

    await waitFor(() => expect(result.current.canSubmitDay).toBe(true));
    act(() => result.current.submitDay());
    await waitFor(() =>
      expect(submitIskurDay).toHaveBeenCalledWith("2026-11-16", "2026-11-17"),
    );
    expect(submitIskurWeek).not.toHaveBeenCalled();
  });

  it("takes no line while the day is being sent", async () => {
    let answer: (week: typeof daily) => void = () => undefined;
    vi.mocked(submitIskurDay).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const result = await renderDay("2026-11-17");
    act(() => result.current.submitDay());
    await waitFor(() => expect(result.current.busy).toBe(true));
    act(() => result.current.addTeamLine());
    const line = result.current.dayLines[0];
    if (!line) throw new Error("no line");
    act(() => result.current.removeLine(line.key));
    expect(result.current.dirty).toBe(false);
    expect(result.current.dayLines).toHaveLength(1);
    act(() => answer(daily));
    await waitFor(() => expect(result.current.busy).toBe(false));
    act(() => result.current.addTeamLine());
    expect(result.current.dayLines).toHaveLength(2);
  });

  it("locks a decided day and takes an objection to that day", async () => {
    vi.mocked(objectToIskurDay).mockResolvedValue(daily);
    const result = await renderDay("2026-11-16");
    expect(result.current.dayEditable).toBe(false);
    expect(result.current.dayLocked).toBe(true);
    expect(result.current.canAddToDay).toBe(false);
    expect(result.current.canObjectHere).toBe(true);
    act(() => result.current.setObjection(" Süre doğru "));
    act(() => result.current.object());
    await waitFor(() =>
      expect(objectToIskurDay).toHaveBeenCalledWith(
        "2026-11-16",
        "2026-11-16",
        "Süre doğru",
      ),
    );
    expect(objectToIskurWeek).not.toHaveBeenCalled();
  });

  it("keeps each day's objection apart, and unsaved lines through one", async () => {
    vi.mocked(getIskurWeek).mockResolvedValue({
      ...daily,
      days: daily.days.map((day) => ({ ...day, decision: rejected })),
    });
    vi.mocked(objectToIskurDay).mockResolvedValue(daily);
    search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-17");
    const { wrapper } = queryWrapper();
    const { result, rerender } = renderHook(() => useIskurWorkLog(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.week).not.toBeNull());
    act(() => result.current.addTeamLine());
    expect(result.current.dayUnsaved).toBe(true);
    act(() => result.current.setObjection("Salı için"));

    search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-16");
    rerender();
    expect(result.current.objection).toBe("");
    act(() => result.current.setObjection("Pazartesi için"));
    act(() => result.current.object());
    await waitFor(() => expect(result.current.objection).toBe(""));
    expect(objectToIskurDay).toHaveBeenCalledWith(
      "2026-11-16",
      "2026-11-16",
      "Pazartesi için",
    );

    search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-17");
    rerender();
    expect(result.current.objection).toBe("Salı için");
    expect(result.current.dayLines).toHaveLength(2);
  });
});
