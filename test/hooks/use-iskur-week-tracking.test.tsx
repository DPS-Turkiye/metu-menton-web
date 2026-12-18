import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useIskurWeekTracking } from "@/hooks/use-iskur-week-tracking";
import { getIskurWeekTracking } from "@/lib/client/iskur-weeks";
import {
  createIskurWeekTracking,
  LEADER_KAAN,
  TEAM_DIGITAL,
} from "@test/fixtures/iskur-weeks";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurWeekTracking: vi.fn(),
}));

describe("useIskurWeekTracking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the table and narrows it with the filters", async () => {
    vi.mocked(getIskurWeekTracking).mockResolvedValue(
      createIskurWeekTracking(),
    );
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurWeekTracking("p/1"), {
      wrapper,
    });
    expect(result.current.loading).toBe(true);
    expect(result.current.rows).toEqual([]);
    await waitFor(() => expect(result.current.rows).toHaveLength(4));
    expect(getIskurWeekTracking).toHaveBeenCalledWith("p/1");
    expect(result.current.filtered).toBe(false);
    expect(result.current.teamName(TEAM_DIGITAL)).toBe("Dijital Dönüşüm");
    expect(result.current.teamName("gone")).toBe("");
    expect(result.current.weekHref("w/1")).toBe(
      "/coordinator/programs/p%2F1/iskur/weeks/w%2F1",
    );
    expect(result.current.queueHref).toBe(
      "/coordinator/programs/p%2F1/iskur/weeks",
    );

    act(() => result.current.setTeam(TEAM_DIGITAL));
    expect(result.current.rows.map((row) => row.fullName)).toEqual([
      "Deniz Arslan",
    ]);
    expect(result.current.filtered).toBe(true);

    act(() => result.current.setTeam(null));
    act(() => result.current.setLeader(LEADER_KAAN.userId));
    expect(result.current.rows.map((row) => row.fullName)).toEqual([
      "Ayşe Yıldız",
    ]);

    act(() => result.current.setLeader(null));
    act(() => result.current.setProblemsOnly(true));
    expect(result.current.rows.map((row) => row.fullName)).toEqual([
      "Ayşe Yıldız",
      "Deniz Arslan",
    ]);

    act(() => result.current.clearFilter());
    expect(result.current.rows).toHaveLength(4);
    expect(result.current.filtered).toBe(false);
  });

  it("says when the table could not be read", async () => {
    vi.mocked(getIskurWeekTracking).mockRejectedValue(new Error("down"));
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurWeekTracking("p1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.tracking).toBeNull();
  });
});
