import { describe, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import {
  getProgramThisWeek,
  getProgramWeekPlan,
  saveProgramWeekPlan,
} from "@/lib/client/program-weeks";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

// An id with a slash and a space proves the path segment is encoded.
const PROGRAM = "prog/1 a";
const P = "/api/coordinator/programs/prog%2F1%20a";
const WEEK = {
  week: 1,
  title: "Tanışma",
  topics: ["Ekip"],
  activities: [],
  deliverables: [],
  inferred: false,
};

const calls: ClientCall[] = [
  {
    title: "getProgramWeekPlan reads the program's plan",
    call: () => getProgramWeekPlan(PROGRAM),
    method: "get",
    args: [`${P}/weeks`],
  },
  {
    title: "saveProgramWeekPlan replaces the whole plan",
    call: () => saveProgramWeekPlan(PROGRAM, [WEEK]),
    method: "put",
    args: [`${P}/weeks`, { weeks: [WEEK] }],
  },
  {
    title: "getProgramThisWeek reads the caller's own week",
    call: () => getProgramThisWeek(),
    method: "get",
    args: ["/api/programs/mine/this-week"],
  },
];

describe("program weeks client", () => {
  itSendsEachClientCall(calls, backendHttp);
});
