import { describe, vi } from "vitest";

import { IskurGroupTaskScope } from "@/interfaces/iskur-group-tasks";
import { IskurTaskKind } from "@/interfaces/iskur-tasks";
import { backendHttp } from "@/lib/client/backend-http";
import {
  copyIskurGroupTasks,
  createIskurGroupTask,
  deleteIskurGroupTask,
  editIskurGroupTask,
  getIskurGroupTasks,
  getIskurTeamGroupTasks,
  markIskurGroupTaskDone,
  reopenIskurGroupTask,
} from "@/lib/client/iskur-group-tasks";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const BASE = "/api/coordinator/programs/p%2F1/iskur/group-tasks";
const input = {
  scope: IskurGroupTaskScope.Unit,
  targetId: "unit1",
  weekStart: "2026-12-07",
  title: "Afiş",
  kind: IskurTaskKind.Event,
  estimatedMinutes: null,
  dueDate: null,
  needsOutput: false,
  description: null,
};

const calls: ClientCall[] = [
  {
    title: "getIskurGroupTasks reads one week",
    call: () => getIskurGroupTasks("p/1", "2026-12-07"),
    method: "get",
    args: [`${BASE}?weekStart=2026-12-07`],
  },
  {
    title: "createIskurGroupTask gives a unit or team a task",
    call: () => createIskurGroupTask("p/1", input),
    method: "post",
    args: [BASE, input],
  },
  {
    title: "editIskurGroupTask changes one",
    call: () => editIskurGroupTask("p/1", "g/1", input),
    method: "put",
    args: [`${BASE}/g%2F1`, input],
  },
  {
    title: "deleteIskurGroupTask removes one",
    call: () => deleteIskurGroupTask("p/1", "g/1"),
    method: "delete",
    args: [`${BASE}/g%2F1`],
  },
  {
    title: "copyIskurGroupTasks copies last week into the week",
    call: () => copyIskurGroupTasks("p/1", "2026-12-07"),
    method: "post",
    args: [`${BASE}/copy-previous-week`, { weekStart: "2026-12-07" }],
  },
  {
    title: "getIskurTeamGroupTasks reads the caller's team for one week",
    call: () => getIskurTeamGroupTasks("2026-12-07"),
    method: "get",
    args: ["/api/iskur/team/group-tasks?weekStart=2026-12-07"],
  },
  {
    title: "markIskurGroupTaskDone marks it done for the leader's team",
    call: () =>
      markIskurGroupTaskDone("g/1", { outputLink: null, outputNote: "ok" }),
    method: "put",
    args: [
      "/api/iskur/group-tasks/g%2F1/done",
      { outputLink: null, outputNote: "ok" },
    ],
  },
  {
    title: "reopenIskurGroupTask opens it again",
    call: () => reopenIskurGroupTask("g/1"),
    method: "delete",
    args: ["/api/iskur/group-tasks/g%2F1/done"],
  },
];

describe("İŞKUR group task client calls", () => {
  itSendsEachClientCall(calls, backendHttp);
});
