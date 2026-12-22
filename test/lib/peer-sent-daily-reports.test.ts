import { describe, expect, it } from "vitest";

import { shownSentDays } from "@/lib/peer-sent-daily-reports";

const days = ["d1", "d2", "d3", "d4"].map((date) => ({ date }));

describe("shownSentDays", () => {
  it("keeps everything up to the limit, or once expanded", () => {
    expect(shownSentDays(days, false, "d1", 4)).toEqual(days);
    expect(shownSentDays(days, true, "d1", 2)).toEqual(days);
  });

  it("cuts to the limit and keeps an open day beyond it listed", () => {
    expect(shownSentDays(days, false, "d1", 2)).toEqual([
      { date: "d1" },
      { date: "d2" },
    ]);
    expect(shownSentDays(days, false, "d4", 2)).toEqual([
      { date: "d1" },
      { date: "d2" },
      { date: "d4" },
    ]);
  });
});
