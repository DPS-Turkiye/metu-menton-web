import { beforeEach, describe, vi } from "vitest";

import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { backendHttp } from "@/lib/client/backend-http";
import {
  createPeerHandMatch,
  endPeerMatch,
  getCoordinatorPeerMatches,
  getPeerHandMatchCandidates,
  getPeerHandMatchSlots,
} from "@/lib/client/coordinator-peer-matches";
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
  {
    title: "getPeerHandMatchCandidates asks for one program's people",
    call: () => getPeerHandMatchCandidates("prog-1"),
    method: "get",
    args: [
      "/api/coordinator/peer-matches/candidates",
      { params: { programId: "prog-1" } },
    ],
  },
  {
    title: "getPeerHandMatchSlots asks for the pair's common free times",
    call: () => getPeerHandMatchSlots("prog-1", "mentor-1", "student-1"),
    method: "get",
    args: [
      "/api/coordinator/peer-matches/slots",
      {
        params: {
          programId: "prog-1",
          mentorId: "mentor-1",
          studentId: "student-1",
        },
      },
    ],
  },
  {
    title: "createPeerHandMatch posts the pair, category, slot and note",
    call: () =>
      createPeerHandMatch({
        programId: "prog-1",
        studentId: "student-1",
        mentorId: "mentor-1",
        category: PeerTopicCategory.CareerInternship,
        slotId: "slot-1",
        note: "Staj",
        override: false,
      }),
    method: "post",
    args: [
      "/api/coordinator/peer-matches",
      {
        programId: "prog-1",
        studentId: "student-1",
        mentorId: "mentor-1",
        category: PeerTopicCategory.CareerInternship,
        slotId: "slot-1",
        note: "Staj",
        override: false,
      },
    ],
  },
  {
    title: "endPeerMatch sends the trimmed reason",
    call: () => endPeerMatch("request/1", "  Yanlış eşleşme  "),
    method: "post",
    args: [
      "/api/coordinator/peer-matches/request%2F1/end",
      { reason: "Yanlış eşleşme" },
    ],
    returnsNothing: true,
  },
  {
    title: "endPeerMatch sends no reason for a blank one",
    call: () => endPeerMatch("request-1", "   "),
    method: "post",
    args: ["/api/coordinator/peer-matches/request-1/end", { reason: null }],
    returnsNothing: true,
  },
];

describe("coordinator peer matches client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  itSendsEachClientCall(calls, backendHttp);
});
