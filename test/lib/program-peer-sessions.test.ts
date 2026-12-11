import { describe, expect, it } from "vitest";

import { PeerSessionState } from "@/interfaces/program-report";
import {
  dayRangeProblem,
  peerSessionsQuery,
  withoutMissingPeople,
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
      status: "NO_SHOW",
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
