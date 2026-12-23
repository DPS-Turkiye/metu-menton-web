import { describe, vi } from "vitest";

import { CoordinatorWarningKind } from "@/interfaces/coordinator-warning";
import { backendHttp } from "@/lib/client/backend-http";
import {
  getCoordinatorWarnings,
  handleCoordinatorWarning,
} from "@/lib/client/coordinator-warnings";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const calls: ClientCall[] = [
  {
    title: "getCoordinatorWarnings reads every program's warnings",
    call: () => getCoordinatorWarnings(null),
    method: "get",
    args: ["/api/coordinator/warnings"],
  },
  {
    title: "getCoordinatorWarnings reads one encoded program",
    call: () => getCoordinatorWarnings("p/1"),
    method: "get",
    args: ["/api/coordinator/warnings?programId=p%2F1"],
  },
  {
    title: "handleCoordinatorWarning marks one warning as handled",
    call: () =>
      handleCoordinatorWarning({
        programId: "p1",
        kind: CoordinatorWarningKind.NoShow,
        subjectKey: "student-1",
      }),
    method: "post",
    args: [
      "/api/coordinator/warnings/handled",
      { programId: "p1", kind: "NO_SHOW", subjectKey: "student-1" },
    ],
  },
];

describe("coordinator warnings client", () => {
  itSendsEachClientCall(calls, backendHttp);
});
