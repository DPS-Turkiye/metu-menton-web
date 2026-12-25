import { afterEach, describe, expect, it, vi } from "vitest";

import { PeerSessionState } from "@/interfaces/program-report";
import {
  currentMonthPeerFilter,
  dayRangeProblem,
  keptPeerSessionsSearch,
  peerSessionsFromSearch,
  peerSessionsQuery,
  peerSessionsSearch,
  withoutMissingPeople,
  withPeerSessionsSearch,
} from "@/lib/program-peer-sessions";
import { DayRangeProblem } from "@/types/program-peer-sessions";

describe("program peer sessions", () => {
  it("leaves an empty filter out of the query", () => {
    expect(
      peerSessionsQuery({
        from: "2026-12-01",
        to: "2026-12-31",
        mentorId: "",
        menteeId: "",
        state: null,
      }),
    ).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(
      peerSessionsQuery({
        from: "2026-12-01",
        to: "2026-12-31",
        mentorId: "m-1",
        menteeId: "s-1",
        state: PeerSessionState.NoShow,
      }),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      mentorId: "m-1",
      menteeId: "s-1",
      state: "NO_SHOW",
    });
  });

  it("takes a range with both days, the first not after the last, of at most a year", () => {
    expect(dayRangeProblem({ from: "2026-12-01", to: "2026-12-01" })).toBe(
      null,
    );
    expect(dayRangeProblem({ from: "2026-12-01", to: "2027-12-01" })).toBe(
      null,
    );
    expect(dayRangeProblem({ from: "", to: "2026-12-01" })).toBe(
      DayRangeProblem.Missing,
    );
    expect(dayRangeProblem({ from: "2026-12-02", to: "2026-12-01" })).toBe(
      DayRangeProblem.EndBeforeStart,
    );
    expect(dayRangeProblem({ from: "2026-12-01", to: "2027-12-02" })).toBe(
      DayRangeProblem.TooLong,
    );
  });
});

describe("withoutMissingPeople", () => {
  const filter = {
    from: "2026-12-01",
    to: "2026-12-31",
    mentorId: "m-1",
    menteeId: "s-1",
    state: null,
  };

  it("keeps the same filter while both people are still choices", () => {
    expect(
      withoutMissingPeople(
        filter,
        [{ id: "m-1", name: "Mert Demir" }],
        [{ id: "s-1", name: "Ayşe Yıldız" }],
      ),
    ).toBe(filter);
  });

  it("drops a person who is no longer a choice and keeps the other", () => {
    expect(
      withoutMissingPeople(filter, [], [{ id: "s-1", name: "Ayşe Yıldız" }]),
    ).toEqual({ ...filter, mentorId: "" });
  });
});

describe("Görüşmeler in the address", () => {
  const NOVEMBER = {
    from: "2026-11-01",
    to: "2026-11-30",
    mentorId: "mentor-1",
    menteeId: "",
    state: PeerSessionState.Held,
  };
  const FALLBACK = {
    from: "2026-12-01",
    to: "2026-12-31",
    mentorId: "",
    menteeId: "",
    state: null,
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes the filters and a page after the first, and reads them back", () => {
    const search = peerSessionsSearch(NOVEMBER, 2);
    expect(search).toBe(
      "from=2026-11-01&to=2026-11-30&mentorId=mentor-1&state=HELD&page=3",
    );
    expect(
      peerSessionsFromSearch(new URLSearchParams(search), FALLBACK),
    ).toEqual({ filter: NOVEMBER, page: 2 });
    expect(peerSessionsSearch(FALLBACK, 0)).toBe(
      "from=2026-12-01&to=2026-12-31",
    );
  });

  it("falls back for each value an address gets wrong", () => {
    const read = peerSessionsFromSearch(
      new URLSearchParams(
        "from=yesterday&to=2026-11-30&mentorId=a%20b&menteeId=mentee-1&state=held&page=-2",
      ),
      FALLBACK,
    );
    expect(read).toEqual({
      filter: {
        from: "2026-12-01",
        to: "2026-11-30",
        mentorId: "",
        menteeId: "mentee-1",
        state: null,
      },
      page: 0,
    });
    expect(
      peerSessionsFromSearch(new URLSearchParams("page=1.5"), FALLBACK).page,
    ).toBe(0);
  });

  it("carries only Görüşmeler's own part, checked, and nothing when there was none", () => {
    expect(
      keptPeerSessionsSearch(
        new URLSearchParams("state=NO_SHOW&page=2&next=https://example.com"),
      ),
    ).toContain("state=NO_SHOW&page=2");
    expect(
      keptPeerSessionsSearch(new URLSearchParams("next=https://example.com")),
    ).toBe("");
    expect(withPeerSessionsSearch("/report", "")).toBe("/report");
    expect(withPeerSessionsSearch("/report", "page=2")).toBe("/report?page=2");
  });

  it("opens on this month, everyone and every state", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 11, 12) });
    expect(currentMonthPeerFilter()).toEqual(FALLBACK);
  });
});
