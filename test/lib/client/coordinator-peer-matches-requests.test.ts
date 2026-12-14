import { beforeEach, describe, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import { getCoordinatorPeerMatches } from "@/lib/client/coordinator-peer-matches";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const calls: ClientCall[] = [
  {
    title:
      "getCoordinatorPeerMatches lists every program's matches without a program",
    call: () => getCoordinatorPeerMatches(null),
    method: "get",
    args: ["/api/coordinator/peer-matches", { params: undefined }],
  },
  {
    title: "getCoordinatorPeerMatches narrows to the chosen program",
    call: () => getCoordinatorPeerMatches("prog-1"),
    method: "get",
    args: [
      "/api/coordinator/peer-matches",
      { params: { programId: "prog-1" } },
    ],
  },
];

describe("coordinator peer matches client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  itSendsEachClientCall(calls, backendHttp);
});
