import { describe, expect, it } from "vitest";

import {
  IskurWeekTrackingState,
  type IskurDayCounts,
} from "@/interfaces/iskur-weeks";
import {
  filterTrackingRows,
  iskurWeekTrackingHref,
  isLate,
  NO_TRACKING_FILTER,
  rowNeedsAttention,
  weekNeedsAttention,
} from "@/lib/iskur-week-tracking";
import {
  createIskurWeekTracking,
  createTrackedWeek,
  createTrackingRow,
  LEADER_KAAN,
  LEADER_ZEYNEP,
  TEAM_DIGITAL,
} from "@test/fixtures/iskur-weeks";

const waiting = (days: number) =>
  createTrackedWeek({
    state: IskurWeekTrackingState.Waiting,
    waitingDays: days,
  });

describe("isLate", () => {
  it("counts a sent week as late once it has waited the allowed days", () => {
    expect(isLate(waiting(2), 3)).toBe(false);
    expect(isLate(waiting(3), 3)).toBe(true);
  });

  it("never calls a decided week late", () => {
    expect(
      isLate(
        createTrackedWeek({
          state: IskurWeekTrackingState.Approved,
          waitingDays: 9,
        }),
        3,
      ),
    ).toBe(false);
  });
});

describe("weekNeedsAttention", () => {
  it("flags an unsent week only once the week is over", () => {
    const unsent = createTrackedWeek();
    expect(weekNeedsAttention(unsent, 3, true)).toBe(true);
    expect(weekNeedsAttention(unsent, 3, false)).toBe(false);
  });

  it("flags a daily program's finished week with a missed day, not one approved as a whole", () => {
    const approved = (days: IskurDayCounts) =>
      createTrackedWeek({ state: IskurWeekTrackingState.Approved, days });
    const daily = approved({ sent: 1, waiting: 0, approved: 1, missed: 1 });
    expect(weekNeedsAttention(daily, 3, true)).toBe(true);
    expect(weekNeedsAttention(daily, 3, false)).toBe(false);
    const both = approved({ sent: 1, waiting: 0, approved: 0, missed: 1 });
    expect(weekNeedsAttention(both, 3, true)).toBe(false);
  });

  it("flags late, sent back and rejected weeks, and an approved one only with an objection", () => {
    expect(weekNeedsAttention(waiting(1), 3, true)).toBe(false);
    expect(weekNeedsAttention(waiting(4), 3, false)).toBe(true);
    expect(
      weekNeedsAttention(
        createTrackedWeek({ state: IskurWeekTrackingState.RevisionRequested }),
        3,
        false,
      ),
    ).toBe(true);
    expect(
      weekNeedsAttention(
        createTrackedWeek({ state: IskurWeekTrackingState.Rejected }),
        3,
        false,
      ),
    ).toBe(true);
    expect(
      weekNeedsAttention(
        createTrackedWeek({ state: IskurWeekTrackingState.Approved }),
        3,
        true,
      ),
    ).toBe(false);
    expect(
      weekNeedsAttention(
        createTrackedWeek({
          state: IskurWeekTrackingState.Approved,
          objected: true,
        }),
        3,
        true,
      ),
    ).toBe(true);
  });

  it("never flags a week from before the intern was placed", () => {
    expect(
      weekNeedsAttention(
        createTrackedWeek({ state: IskurWeekTrackingState.NotExpected }),
        3,
        true,
      ),
    ).toBe(false);
  });
});

describe("rowNeedsAttention", () => {
  it("looks at both weeks", () => {
    expect(rowNeedsAttention(createTrackingRow(), 3)).toBe(false);
    expect(
      rowNeedsAttention(createTrackingRow({ thisWeek: waiting(5) }), 3),
    ).toBe(true);
  });
});

describe("filterTrackingRows", () => {
  const { rows } = createIskurWeekTracking();
  const names = (kept: ReturnType<typeof filterTrackingRows>) =>
    kept.map((row) => row.fullName);

  it("keeps every row without a filter", () => {
    expect(names(filterTrackingRows(rows, NO_TRACKING_FILTER, 3))).toEqual([
      "Ayşe Yıldız",
      "Mert Demir",
      "Zeynep Kaya",
      "Deniz Arslan",
    ]);
  });

  it("keeps one team", () => {
    expect(
      names(
        filterTrackingRows(
          rows,
          { ...NO_TRACKING_FILTER, teamId: TEAM_DIGITAL },
          3,
        ),
      ),
    ).toEqual(["Deniz Arslan"]);
  });

  it("keeps a leader and the people whose week they review", () => {
    expect(
      names(
        filterTrackingRows(
          rows,
          { ...NO_TRACKING_FILTER, leaderId: LEADER_ZEYNEP.userId },
          3,
        ),
      ),
    ).toEqual(["Mert Demir", "Zeynep Kaya"]);
    expect(
      names(
        filterTrackingRows(
          rows,
          { ...NO_TRACKING_FILTER, leaderId: LEADER_KAAN.userId },
          3,
        ),
      ),
    ).toEqual(["Ayşe Yıldız"]);
  });

  it("keeps only the rows that need attention", () => {
    expect(
      names(
        filterTrackingRows(
          rows,
          { ...NO_TRACKING_FILTER, problemsOnly: true },
          3,
        ),
      ),
    ).toEqual(["Ayşe Yıldız", "Deniz Arslan"]);
  });
});

describe("iskurWeekTrackingHref", () => {
  it("lands on the table of the program's İŞKUR tab", () => {
    expect(iskurWeekTrackingHref("p/1")).toBe(
      "/coordinator/programs/p%2F1/iskur#haftalik-kayitlar",
    );
  });
});
