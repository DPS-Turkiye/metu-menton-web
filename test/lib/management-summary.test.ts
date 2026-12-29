import { describe, expect, it } from "vitest";

import {
  ProgramFeature,
  ProgramStatus,
  ProgramType,
} from "@/interfaces/program";
import {
  iskurTiles,
  peerTiles,
  runningSummaryPrograms,
  semesterRange,
  summaryHours,
  summaryMonthRange,
  summaryMonths,
} from "@/lib/management-summary";
import {
  ChangeDirection,
  SummaryNumber,
  type SummaryTile,
} from "@/types/management-summary";
import {
  managementSummary,
  summaryPeer,
  summaryPeriod,
} from "@test/fixtures/management-summary";

const TODAY = "2026-12-25";

function tile(tiles: SummaryTile[], id: SummaryNumber) {
  const found = tiles.find((item) => item.id === id);
  if (!found) throw new Error(`no tile ${id}`);
  return found;
}

describe("summaryMonths", () => {
  it("lists a running program's months up to this one, latest first, over a new year", () => {
    expect(
      summaryMonths(
        { startDate: "2026-10-05", endDate: "2027-01-20" },
        "2027-01-03",
      ),
    ).toEqual(["2027-01", "2026-12", "2026-11", "2026-10"]);
  });

  it("stops at a finished program's last month", () => {
    expect(
      summaryMonths({ startDate: "2026-02-10", endDate: "2026-03-31" }, TODAY),
    ).toEqual(["2026-03", "2026-02"]);
  });

  it("offers the first month of a program that has not begun", () => {
    expect(
      summaryMonths({ startDate: "2027-02-10", endDate: "2027-06-30" }, TODAY),
    ).toEqual(["2027-02"]);
  });

  it("goes a year back when the program has no start", () => {
    const months = summaryMonths({ startDate: null }, TODAY);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2026-12");
    expect(months[11]).toBe("2026-01");
  });
});

describe("summaryMonthRange", () => {
  it("covers the whole month, a leap February too", () => {
    expect(summaryMonthRange("2026-12")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(summaryMonthRange("2028-02").to).toBe("2028-02-29");
  });
});

describe("summaryHours", () => {
  it("keeps quarters of an hour, so topics add up to the total", () => {
    expect(summaryHours(45) + summaryHours(45)).toBe(summaryHours(90));
    expect(summaryHours(50)).toBe(0.83);
  });
});

describe("semesterRange", () => {
  it("is the program's own dates", () => {
    expect(
      semesterRange({ startDate: "2026-10-05", endDate: "2027-01-20" }),
    ).toEqual({ from: "2026-10-05", to: "2027-01-20" });
  });

  it("is not offered without both dates or for more than a year", () => {
    expect(semesterRange({ startDate: "2026-10-05" })).toBeNull();
    expect(semesterRange({ endDate: "2026-10-05" })).toBeNull();
    expect(
      semesterRange({ startDate: "2025-10-05", endDate: "2026-12-20" }),
    ).toBeNull();
  });
});

describe("runningSummaryPrograms", () => {
  const semester = {
    type: ProgramType.Semester,
    status: ProgramStatus.Active,
    features: [ProgramFeature.PeerMentoring, ProgramFeature.OfficeHours],
    startDate: "2026-10-05",
  };

  it("keeps a running program with peer mentoring", () => {
    expect(runningSummaryPrograms([semester], TODAY)).toEqual([semester]);
  });

  it("leaves out drafts, finished ones, ones yet to begin and ones without peer mentoring", () => {
    expect(
      runningSummaryPrograms(
        [
          { ...semester, status: ProgramStatus.Draft },
          { ...semester, status: ProgramStatus.Completed },
          { ...semester, startDate: "2027-02-01" },
          { ...semester, features: [ProgramFeature.OfficeHours] },
        ],
        TODAY,
      ),
    ).toEqual([]);
  });

  it("leaves out a program whose peer mentoring is not the coordinator's", () => {
    const theirs = { ...semester, myFeatures: [ProgramFeature.PeerMentoring] };
    const others = { ...semester, myFeatures: [ProgramFeature.OfficeHours] };
    expect(runningSummaryPrograms([theirs, others], TODAY)).toEqual([theirs]);
  });
});

describe("summary tiles", () => {
  it("says which way each number went, and by how much", () => {
    const tiles = peerTiles(managementSummary());
    expect(tile(tiles, SummaryNumber.ActiveStudents)).toMatchObject({
      value: 31,
      change: { direction: ChangeDirection.Up, amount: 3 },
    });
    expect(tile(tiles, SummaryNumber.SessionsHeld).change).toEqual({
      direction: ChangeDirection.Down,
      amount: 2,
    });
    expect(tile(tiles, SummaryNumber.ActiveMatches).change).toEqual({
      direction: ChangeDirection.Same,
      amount: 0,
    });
  });

  it("rounds the change the way the numbers are rounded", () => {
    const tiles = peerTiles(managementSummary());
    expect(tile(tiles, SummaryNumber.SessionHours)).toMatchObject({
      value: 18.5,
      change: { direction: ChangeDirection.Down, amount: 1.5 },
    });
    expect(tile(tiles, SummaryNumber.Rating).change?.amount).toBe(0.3);
  });

  it("has no change when either side is not known", () => {
    const tiles = peerTiles(managementSummary());
    expect(tile(tiles, SummaryNumber.EnrolledStudents)).toMatchObject({
      value: 40,
      change: null,
    });
    const logs = tile(
      iskurTiles(managementSummary()),
      SummaryNumber.WeeklyLogs,
    );
    expect(logs).toMatchObject({ value: 14, change: null });
  });

  it("has no change without a period before", () => {
    const tiles = peerTiles(managementSummary({ previous: null }));
    expect(tiles.every((item) => item.change === null)).toBe(true);
  });

  it("keeps a number that is not known apart from 0", () => {
    const peer = summaryPeer({
      rating: { average: null, ratedSessions: 2, heldSessions: 24 },
    });
    const tiles = peerTiles(
      managementSummary({ period: summaryPeriod({ peer }) }),
    );
    expect(tile(tiles, SummaryNumber.Rating).value).toBeNull();
    expect(tile(tiles, SummaryNumber.NotMarked).value).toBe(0);
  });

  it("knows no İŞKUR number when the period has none", () => {
    const tiles = iskurTiles(
      managementSummary({ period: summaryPeriod({ iskur: null }) }),
    );
    expect(tiles.map((item) => item.value)).toEqual([null, null]);
  });
});
