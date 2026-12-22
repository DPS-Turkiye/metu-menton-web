import type { QueryClient } from "@tanstack/react-query";

import { ISKUR_WEEK_KEY } from "@/lib/iskur-weeks";

/**
 * Query keys of the peer-mentor reports. Every one starts with {@link PEER_REPORTS_QUERY_KEY}, so sending a meeting
 * report, a day or a week refreshes all report views at once. Shared by the report screens; keep new keys here.
 */
export const PEER_REPORTS_QUERY_KEY = ["peer-reports"] as const;

export function peerMeetingReportQueryKey(meetingId: string) {
  return [...PEER_REPORTS_QUERY_KEY, "meeting", meetingId] as const;
}

/** The held meetings between two days ("yyyy-mm-dd", both included), with their report state. */
export function peerReportMeetingsQueryKey(from: string, to: string) {
  return [...PEER_REPORTS_QUERY_KEY, "meetings", from, to] as const;
}

export function peerDailyReportQueryKey(day: string) {
  return [...PEER_REPORTS_QUERY_KEY, "days", day] as const;
}

/** "Geçmiş raporlar": every sent day; sending a day refreshes it with the other report views. */
export function peerSentDailyReportsQueryKey() {
  return [...PEER_REPORTS_QUERY_KEY, "days-sent"] as const;
}

export function peerReportWeekQueryKey(weekStart: string) {
  return [...PEER_REPORTS_QUERY_KEY, "week-days", weekStart] as const;
}

/**
 * After a save: the other report views count what changed, so they refresh from the server. The saved report's own
 * query already holds the server's answer; refetching it could race the mentor's typing.
 */
export function refreshOtherReportViews(
  queryClient: QueryClient,
  own: readonly unknown[],
) {
  void queryClient.invalidateQueries({
    queryKey: PEER_REPORTS_QUERY_KEY,
    predicate: (candidate) =>
      !candidate.queryKey.every((part, index) => part === own[index]),
  });
  // Çalışma kaydı and the İŞKUR home count the same mentoring minutes.
  void queryClient.invalidateQueries({ queryKey: [ISKUR_WEEK_KEY] });
}
