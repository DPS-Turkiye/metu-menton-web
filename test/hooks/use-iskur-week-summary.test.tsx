import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useIskurWeekSummary } from "@/hooks/use-iskur-week-summary";
import { getIskurWeekSummary } from "@/lib/client/iskur-weeks";
import { createIskurWeekSummary } from "@test/fixtures/iskur-weeks";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurWeekSummary: vi.fn(),
}));

describe("useIskurWeekSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads one line per program, with the way to its table and queue", async () => {
    vi.mocked(getIskurWeekSummary).mockResolvedValue([
      createIskurWeekSummary({ programId: "p/1" }),
    ]);
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurWeekSummary(null, true), {
      wrapper,
    });
    await waitFor(() => expect(result.current.lines).toHaveLength(1));
    expect(getIskurWeekSummary).toHaveBeenCalledWith(null);
    expect(result.current.lines[0]).toMatchObject({
      notSentLastWeek: 2,
      trackingHref: "/coordinator/programs/p%2F1/iskur#haftalik-kayitlar",
      queueHref: "/coordinator/programs/p%2F1/iskur/weeks",
    });
  });

  it("asks nothing where İŞKUR does not run, and reports a failed read", async () => {
    const { wrapper } = queryWrapper();
    const off = renderHook(() => useIskurWeekSummary("p1", false), {
      wrapper,
    });
    expect(off.result.current.lines).toEqual([]);
    expect(getIskurWeekSummary).not.toHaveBeenCalled();

    vi.mocked(getIskurWeekSummary).mockRejectedValue(new Error("down"));
    const on = renderHook(() => useIskurWeekSummary("p1", true), { wrapper });
    await waitFor(() => expect(on.result.current.failed).toBe(true));
    expect(getIskurWeekSummary).toHaveBeenCalledWith("p1");
  });
});
