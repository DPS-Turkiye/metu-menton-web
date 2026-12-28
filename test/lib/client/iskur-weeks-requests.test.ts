import { describe, vi } from "vitest";

import {
  IskurReportFrequency,
  IskurWeekDecision,
} from "@/interfaces/iskur-weeks";
import { backendHttp } from "@/lib/client/backend-http";
import {
  addIskurSupportEntry,
  decideIskurFallbackDays,
  decideIskurFallbackWeek,
  decideIskurLeaderDays,
  decideIskurLeaderWeek,
  getIskurFallbackQueue,
  getIskurFallbackWeek,
  getIskurLeaderQueue,
  getIskurLeaderWeek,
  getIskurReportFrequency,
  getIskurWeek,
  getIskurWeekSummary,
  getIskurWeekTracking,
  objectToIskurDay,
  objectToIskurWeek,
  saveIskurWeekEntries,
  setIskurReportFrequency,
  submitIskurDay,
  submitIskurWeek,
} from "@/lib/client/iskur-weeks";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const decision = {
  decision: IskurWeekDecision.Reject,
  timeMatchesWork: false,
  effortDocumented: false,
  outputsSufficient: false,
  reason: "Eksik",
};
const dayDecision = { ...decision, dates: ["2026-11-17", "2026-11-18"] };
const support = { activityId: "a1", date: "2026-11-18", minutes: 60 };
const WEEK = "/api/iskur/week/2026-11-16";
const FALLBACK = "/api/coordinator/programs/p%2F1/iskur/weeks";

const calls: ClientCall[] = [
  {
    title: "getIskurWeek reads this week",
    call: () => getIskurWeek(null),
    method: "get",
    args: ["/api/iskur/week"],
  },
  {
    title: "getIskurWeek reads a week",
    call: () => getIskurWeek("2026-11-09"),
    method: "get",
    args: ["/api/iskur/week?weekStart=2026-11-09"],
  },
  {
    title: "saveIskurWeekEntries saves the lines",
    call: () => saveIskurWeekEntries("2026-11-16", []),
    method: "put",
    args: [`${WEEK}/entries`, { entries: [] }],
  },
  {
    title: "addIskurSupportEntry adds a support line",
    call: () => addIskurSupportEntry("2026-11-16", support),
    method: "post",
    args: [`${WEEK}/support-activity`, support],
  },
  {
    title: "submitIskurWeek sends the week",
    call: () => submitIskurWeek("2026-11-16"),
    method: "post",
    args: [`${WEEK}/submit`],
  },
  {
    title: "objectToIskurWeek objects",
    call: () => objectToIskurWeek("2026-11-16", "Katılmıyorum"),
    method: "post",
    args: [`${WEEK}/objection`, { objection: "Katılmıyorum" }],
  },
  {
    title: "submitIskurDay sends one day",
    call: () => submitIskurDay("2026-11-16", "2026-11-17"),
    method: "post",
    args: [`${WEEK}/days/2026-11-17/submit`],
  },
  {
    title: "objectToIskurDay objects to a day's decision",
    call: () => objectToIskurDay("2026-11-16", "2026-11-17", "Katılmıyorum"),
    method: "post",
    args: [`${WEEK}/days/2026-11-17/objection`, { objection: "Katılmıyorum" }],
  },
  {
    title: "decideIskurLeaderDays decides days",
    call: () => decideIskurLeaderDays("w1", dayDecision),
    method: "post",
    args: ["/api/iskur/leader/weeks/w1/days/decision", dayDecision],
  },
  {
    title: "decideIskurFallbackDays decides a fallback week's days",
    call: () => decideIskurFallbackDays("p/1", "w1", dayDecision),
    method: "post",
    args: [`${FALLBACK}/w1/days/decision`, dayDecision],
  },
  {
    title: "getIskurReportFrequency reads the program's choice",
    call: () => getIskurReportFrequency("p/1"),
    method: "get",
    args: [`${FALLBACK}/frequency`],
  },
  {
    title: "setIskurReportFrequency saves it",
    call: () => setIskurReportFrequency("p/1", IskurReportFrequency.Both),
    method: "put",
    args: [`${FALLBACK}/frequency`, { frequency: IskurReportFrequency.Both }],
  },
  {
    title: "getIskurLeaderQueue reads the queue",
    call: () => getIskurLeaderQueue(null),
    method: "get",
    args: ["/api/iskur/leader/weeks"],
  },
  {
    title: "getIskurLeaderWeek reads a week",
    call: () => getIskurLeaderWeek("w/1"),
    method: "get",
    args: ["/api/iskur/leader/weeks/w%2F1"],
  },
  {
    title: "decideIskurLeaderWeek decides",
    call: () => decideIskurLeaderWeek("w1", decision),
    method: "post",
    args: ["/api/iskur/leader/weeks/w1/decision", decision],
  },
  {
    title: "getIskurFallbackQueue reads the coordinators' queue",
    call: () => getIskurFallbackQueue("p/1", "2026-11-16"),
    method: "get",
    args: [`${FALLBACK}?weekStart=2026-11-16`],
  },
  {
    title: "getIskurFallbackWeek reads a fallback week",
    call: () => getIskurFallbackWeek("p/1", "w1"),
    method: "get",
    args: [`${FALLBACK}/w1`],
  },
  {
    title: "decideIskurFallbackWeek decides a fallback week",
    call: () => decideIskurFallbackWeek("p/1", "w1", decision),
    method: "post",
    args: [`${FALLBACK}/w1/decision`, decision],
  },
  {
    title: "getIskurWeekTracking reads the İŞKUR tab's weekly-log table",
    call: () => getIskurWeekTracking("p/1"),
    method: "get",
    args: [`${FALLBACK}/tracking`],
  },
  {
    title: "getIskurWeekSummary reads the home box for every program",
    call: () => getIskurWeekSummary(null),
    method: "get",
    args: ["/api/coordinator/iskur/weeks/summary"],
  },
  {
    title: "getIskurWeekSummary reads the home box for one program",
    call: () => getIskurWeekSummary("p/1"),
    method: "get",
    args: ["/api/coordinator/iskur/weeks/summary?programId=p%2F1"],
  },
];

describe("İŞKUR week client calls", () => {
  itSendsEachClientCall(calls, backendHttp);
});
