import { describe, expect, it } from "vitest";

import {
  peerDailyReportQueryKey,
  peerMeetingReportQueryKey,
  refreshOtherReportViews,
} from "@/hooks/peer-report-queries";
import { iskurWeekQueryKey } from "@/lib/iskur-weeks";
import { createTestQueryClient } from "@test/test-utils";

describe("refreshOtherReportViews", () => {
  it("refreshes the other report views and the İŞKUR week, not the saved report", () => {
    const client = createTestQueryClient();
    const own = peerMeetingReportQueryKey("meeting-1");
    const day = peerDailyReportQueryKey("2026-11-17");
    const week = iskurWeekQueryKey("2026-11-16");
    for (const key of [own, day, week]) client.setQueryData(key, {});

    refreshOtherReportViews(client, own);

    const stale = (key: readonly unknown[]) =>
      client.getQueryState(key)?.isInvalidated;
    expect(stale(day)).toBe(true);
    expect(stale(week)).toBe(true);
    expect(stale(own)).toBe(false);
  });
});
