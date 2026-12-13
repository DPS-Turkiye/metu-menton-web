import { describe, expect, it } from "vitest";

import {
  filterProgramStatisticsParticipants,
  isMentorAtCapacity,
  ParticipantRoleFilter,
} from "@/lib/program-statistics";
import {
  idleStudentRow,
  peerMentorRow,
  studentRow,
} from "@test/fixtures/program-statistics";

describe("program statistics helpers", () => {
  const rows = [
    peerMentorRow({ fullName: "İrem Mentor", department: "İstatistik" }),
    studentRow({ fullName: "Işık Student", department: "Fizik" }),
    idleStudentRow({ fullName: "Zero Student", email: "zero@example.invalid" }),
  ];

  it("filters by role", () => {
    expect(
      filterProgramStatisticsParticipants(rows, {
        query: "",
        role: ParticipantRoleFilter.All,
      }),
    ).toHaveLength(3);
    expect(
      filterProgramStatisticsParticipants(rows, {
        query: "",
        role: ParticipantRoleFilter.PeerMentors,
      }).map((row) => row.userId),
    ).toEqual(["mentor-1"]);
    expect(
      filterProgramStatisticsParticipants(rows, {
        query: "",
        role: ParticipantRoleFilter.Students,
      }).map((row) => row.userId),
    ).toEqual(["student-1", "student-2"]);
  });

  it("matches name, email and department using Turkish case folding including ASCII I/i", () => {
    expect(
      filterProgramStatisticsParticipants(rows, {
        query: "  ISTATISTIK ",
        role: ParticipantRoleFilter.All,
      }).map((row) => row.userId),
    ).toEqual(["mentor-1"]);
    expect(
      filterProgramStatisticsParticipants(rows, {
        query: "işik",
        role: ParticipantRoleFilter.All,
      }).map((row) => row.userId),
    ).toEqual(["student-1"]);
    expect(
      filterProgramStatisticsParticipants(rows, {
        query: "zero@example",
        role: ParticipantRoleFilter.All,
      }).map((row) => row.userId),
    ).toEqual(["student-2"]);
  });

  it("identifies when a peer mentor reached mentee capacity", () => {
    expect(
      isMentorAtCapacity({
        activeMentees: 3,
        menteeCapacity: 3,
        openIncomingRequests: 0,
        acceptingRequests: true,
      }),
    ).toBe(true);
    expect(
      isMentorAtCapacity({
        activeMentees: 2,
        menteeCapacity: 3,
        openIncomingRequests: 0,
        acceptingRequests: true,
      }),
    ).toBe(false);
    expect(
      isMentorAtCapacity({
        activeMentees: 5,
        menteeCapacity: null,
        openIncomingRequests: 0,
        acceptingRequests: true,
      }),
    ).toBe(false);
  });
});
