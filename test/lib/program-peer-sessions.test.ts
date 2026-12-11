import { describe, expect, it } from "vitest";

import { ProgramFeature, ProgramType } from "@/interfaces/program";
import { PeerSessionState } from "@/interfaces/program-report";
import {
  hasPeerSessions,
  isValidDayRange,
  peerSessionsQuery,
} from "@/lib/program-peer-sessions";
import { reportOverview } from "@test/fixtures/program-report";

function program(type: ProgramType, features: ProgramFeature[]) {
  const [base] = reportOverview().programs;
  return base ? { ...base, type, features } : undefined;
}

describe("program peer sessions", () => {
  it("lists peer sessions only for a program that runs peer mentoring", () => {
    expect(hasPeerSessions(undefined)).toBe(false);
    expect(hasPeerSessions(program(ProgramType.StartupMentoring, []))).toBe(
      false,
    );
    expect(
      hasPeerSessions(
        program(ProgramType.Semester, [ProgramFeature.OfficeHours]),
      ),
    ).toBe(false);
    expect(
      hasPeerSessions(
        program(ProgramType.Semester, [ProgramFeature.PeerMentoring]),
      ),
    ).toBe(true);
    expect(hasPeerSessions(program(ProgramType.PeerMentoring, []))).toBe(true);
  });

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

  it("takes a range only with both days, the first not after the last", () => {
    expect(isValidDayRange({ from: "2026-12-01", to: "2026-12-01" })).toBe(
      true,
    );
    expect(isValidDayRange({ from: "2026-12-02", to: "2026-12-01" })).toBe(
      false,
    );
    expect(isValidDayRange({ from: "", to: "2026-12-01" })).toBe(false);
  });
});
