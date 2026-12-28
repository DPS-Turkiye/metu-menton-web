import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  useIskurFallbackQueue,
  useIskurReview,
  useIskurReviewQueue,
} from "@/hooks/use-iskur-review";
import {
  IskurReportFrequency,
  IskurWeekDecision,
  IskurWeekStatus,
} from "@/interfaces/iskur-weeks";
import {
  decideIskurFallbackDays,
  decideIskurFallbackWeek,
  decideIskurLeaderDays,
  decideIskurLeaderWeek,
  getIskurFallbackQueue,
  getIskurFallbackWeek,
  getIskurLeaderQueue,
  getIskurLeaderWeek,
} from "@/lib/client/iskur-weeks";
import {
  createIskurLeaderDay,
  createIskurLeaderWeek,
  WEEK_ID,
} from "@test/fixtures/iskur-weeks";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/iskur-weeks", () => ({
  decideIskurFallbackDays: vi.fn(),
  decideIskurFallbackWeek: vi.fn(),
  decideIskurLeaderDays: vi.fn(),
  decideIskurLeaderWeek: vi.fn(),
  getIskurFallbackQueue: vi.fn(),
  getIskurFallbackWeek: vi.fn(),
  getIskurLeaderQueue: vi.fn(),
  getIskurLeaderWeek: vi.fn(),
}));

describe("useIskurReview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurLeaderWeek).mockResolvedValue(createIskurLeaderWeek());
    vi.mocked(getIskurFallbackWeek).mockResolvedValue(createIskurLeaderWeek());
  });

  it("needs a reason for a revision, then sends the leader's decision", async () => {
    vi.mocked(decideIskurLeaderWeek).mockResolvedValue(
      createIskurLeaderWeek({
        status: IskurWeekStatus.RevisionRequested,
        canDecide: false,
      }),
    );
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => useIskurReview({ programId: null }, WEEK_ID),
      { wrapper },
    );
    await waitFor(() => expect(result.current.week).not.toBeNull());
    expect(result.current.canSubmit).toBe(false);
    act(() => result.current.setDecision(IskurWeekDecision.Revision));
    act(() => result.current.setTimeMatchesWork(true));
    act(() => result.current.setEffortDocumented(true));
    act(() => result.current.setOutputsSufficient(false));
    expect(result.current.canSubmit).toBe(false);
    act(() => result.current.setReason("Çıktı bağlantısı eksik"));
    expect(result.current.canSubmit).toBe(true);
    act(() => result.current.submit());
    await waitFor(() => expect(result.current.week?.canDecide).toBe(false));
    expect(decideIskurLeaderWeek).toHaveBeenCalledWith(WEEK_ID, {
      decision: IskurWeekDecision.Revision,
      timeMatchesWork: true,
      effortDocumented: true,
      outputsSufficient: false,
      reason: "Çıktı bağlantısı eksik",
    });
    expect(result.current.form.decision).toBeNull();
    expect(result.current.hrefOf("w2")).toBe("/student/team/weeks/w2");
  });

  it("goes through the coordinator endpoints for a fallback week", async () => {
    vi.mocked(decideIskurFallbackWeek).mockResolvedValue(
      createIskurLeaderWeek(),
    );
    const { queryClient, wrapper } = queryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(
      () => useIskurReview({ programId: "p1" }, WEEK_ID),
      { wrapper },
    );
    await waitFor(() => expect(result.current.week).not.toBeNull());
    expect(getIskurFallbackWeek).toHaveBeenCalledWith("p1", WEEK_ID);
    act(() => result.current.setDecision(IskurWeekDecision.Approve));
    act(() => result.current.submit());
    await waitFor(() =>
      expect(decideIskurFallbackWeek).toHaveBeenCalledTimes(1),
    );
    expect(result.current.hrefOf("w2")).toBe(
      "/coordinator/programs/p1/iskur/weeks/w2",
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["iskur-week-tracking"],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["iskur-week-summary"],
    });
  });
});

describe("useIskurReview read-only", () => {
  it("tells a coordinator a sent member's week waits for its leader", async () => {
    vi.mocked(getIskurFallbackWeek).mockResolvedValue(
      createIskurLeaderWeek({
        status: IskurWeekStatus.Submitted,
        canDecide: false,
      }),
    );
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => useIskurReview({ programId: "p1" }, WEEK_ID),
      { wrapper },
    );
    await waitFor(() => expect(result.current.week).not.toBeNull());
    expect(result.current.awaitingLeader).toBe(true);
  });
});

describe("useIskurFallbackQueue", () => {
  it("moves a week at a time, never past this week", async () => {
    vi.mocked(getIskurFallbackQueue).mockResolvedValue({
      weekStart: "2026-11-16",
      people: [],
    });
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurFallbackQueue("p1"), {
      wrapper,
    });
    expect(result.current.isThisWeek).toBe(true);
    const thisWeek = result.current.weekLabel;
    act(() => result.current.nextWeek());
    expect(result.current.weekLabel).toBe(thisWeek);
    act(() => result.current.previousWeek());
    expect(result.current.isThisWeek).toBe(false);
    expect(result.current.weekLabel).not.toBe(thisWeek);
    await waitFor(() => expect(getIskurFallbackQueue).toHaveBeenCalledTimes(2));
    act(() => result.current.nextWeek());
    expect(result.current.isThisWeek).toBe(true);
  });
});

describe("useIskurReviewQueue", () => {
  it("reads the leader's or the coordinators' queue, only when asked", async () => {
    vi.mocked(getIskurLeaderQueue).mockResolvedValue({
      weekStart: "2026-11-16",
      people: [],
    });
    vi.mocked(getIskurFallbackQueue).mockResolvedValue({
      weekStart: "2026-11-16",
      people: createIskurLeaderWeek().queue,
    });
    const { wrapper } = queryWrapper();
    const off = renderHook(
      () => useIskurReviewQueue({ programId: null }, "2026-11-16", false),
      { wrapper },
    );
    expect(off.result.current.loading).toBe(false);
    expect(getIskurLeaderQueue).not.toHaveBeenCalled();
    const coordinators = renderHook(
      () => useIskurReviewQueue({ programId: "p1" }, null),
      { wrapper },
    );
    await waitFor(() =>
      expect(coordinators.result.current.people).toHaveLength(2),
    );
    expect(getIskurFallbackQueue).toHaveBeenCalledWith("p1", null);
  });
});

describe("useIskurReview in a daily program", () => {
  const MONDAY = "2026-11-16";
  const TUESDAY = "2026-11-17";
  const waiting = createIskurLeaderWeek({
    frequency: IskurReportFrequency.Daily,
    status: IskurWeekStatus.Draft,
    canDecide: false,
    days: [
      createIskurLeaderDay({ date: MONDAY }),
      createIskurLeaderDay({ date: TUESDAY }),
      createIskurLeaderDay({
        date: "2026-11-18",
        status: IskurWeekStatus.Approved,
        canDecide: false,
      }),
    ],
  });
  const approve = {
    decision: IskurWeekDecision.Approve,
    timeMatchesWork: false,
    effortDocumented: false,
    outputsSufficient: false,
    reason: null,
  };

  it("needs a day picked, then decides the picked days together", async () => {
    vi.mocked(getIskurLeaderWeek).mockResolvedValue(waiting);
    vi.mocked(decideIskurLeaderDays).mockResolvedValue(waiting);
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => useIskurReview({ programId: null }, WEEK_ID),
      { wrapper },
    );
    await waitFor(() => expect(result.current.canDecide).toBe(true));
    expect(result.current.daysToDecide.map((day) => day.date)).toEqual([
      MONDAY,
      TUESDAY,
    ]);
    act(() => result.current.setDecision(IskurWeekDecision.Approve));
    expect(result.current.canSubmit).toBe(false);
    act(() => result.current.toggleDay(TUESDAY));
    act(() => result.current.toggleDay(MONDAY));
    act(() => result.current.submit());
    await waitFor(() =>
      expect(decideIskurLeaderDays).toHaveBeenCalledWith(WEEK_ID, {
        ...approve,
        dates: [MONDAY, TUESDAY],
      }),
    );
    await waitFor(() => expect(result.current.isPicked(MONDAY)).toBe(false));
  });

  it("reads the days again after a refused decision", async () => {
    vi.mocked(getIskurLeaderWeek).mockResolvedValueOnce(waiting);
    vi.mocked(getIskurLeaderWeek).mockResolvedValue({
      ...waiting,
      days: [createIskurLeaderDay({ date: TUESDAY })],
    });
    vi.mocked(decideIskurLeaderDays).mockRejectedValue(new Error("409"));
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => useIskurReview({ programId: null }, WEEK_ID),
      { wrapper },
    );
    await waitFor(() => expect(result.current.canDecide).toBe(true));
    act(() => result.current.setDecision(IskurWeekDecision.Approve));
    act(() => result.current.toggleDay(MONDAY));
    act(() => result.current.submit());
    await waitFor(() =>
      expect(result.current.daysToDecide.map((day) => day.date)).toEqual([
        TUESDAY,
      ]),
    );
    expect(result.current.isPicked(MONDAY)).toBe(false);
  });

  it("decides a leader's own day through the coordinators' endpoint, and can unpick", async () => {
    vi.mocked(getIskurFallbackWeek).mockResolvedValue(waiting);
    vi.mocked(decideIskurFallbackDays).mockResolvedValue(waiting);
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => useIskurReview({ programId: "p1" }, WEEK_ID),
      { wrapper },
    );
    await waitFor(() => expect(result.current.canDecide).toBe(true));
    act(() => result.current.setDecision(IskurWeekDecision.Approve));
    act(() => result.current.toggleDay(MONDAY));
    act(() => result.current.toggleDay(TUESDAY));
    act(() => result.current.toggleDay(MONDAY));
    act(() => result.current.submit());
    await waitFor(() =>
      expect(decideIskurFallbackDays).toHaveBeenCalledWith("p1", WEEK_ID, {
        ...approve,
        dates: [TUESDAY],
      }),
    );
  });

  it("tells a coordinator that a member's sent day waits for the leader", async () => {
    vi.mocked(getIskurFallbackWeek).mockResolvedValue({
      ...waiting,
      days: [createIskurLeaderDay({ canDecide: false })],
    });
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => useIskurReview({ programId: "p1" }, WEEK_ID),
      { wrapper },
    );
    await waitFor(() => expect(result.current.week).not.toBeNull());
    expect(result.current.awaitingLeader).toBe(true);
  });
});
