import { describe, expect, it } from "vitest";

import {
  ParticipantActivityFilter,
  ProgramParticipantRole,
} from "@/interfaces/program-statistics";
import {
  filterProgramStatisticsParticipants,
  isMentorAtCapacity,
  ParticipantRoleFilter,
  statisticsExportFilter,
} from "@/lib/program-statistics";
import {
  idleStudentRow,
  peerMentorRow,
  studentRow,
} from "@test/fixtures/program-statistics";

const everyone = {
  query: "",
  role: ParticipantRoleFilter.All,
  activity: ParticipantActivityFilter.All,
};

describe("program statistics helpers", () => {
  const rows = [
    peerMentorRow({ fullName: "İrem Mentor", department: "İstatistik" }),
    studentRow({ fullName: "Işık Student", department: "Fizik" }),
    idleStudentRow({ fullName: "Zero Student", email: "zero@example.invalid" }),
  ];

  it("filters by role", () => {
    expect(
      filterProgramStatisticsParticipants(rows, {
        ...everyone,
      }),
    ).toHaveLength(3);
    expect(
      filterProgramStatisticsParticipants(rows, {
        ...everyone,
        role: ParticipantRoleFilter.PeerMentors,
      }).map((row) => row.userId),
    ).toEqual(["mentor-1"]);
    expect(
      filterProgramStatisticsParticipants(rows, {
        ...everyone,
        role: ParticipantRoleFilter.Students,
      }).map((row) => row.userId),
    ).toEqual(["student-1", "student-2"]);
  });

  it("matches name, email and department using Turkish case folding including ASCII I/i", () => {
    expect(
      filterProgramStatisticsParticipants(rows, {
        ...everyone,
        query: "  ISTATISTIK ",
      }).map((row) => row.userId),
    ).toEqual(["mentor-1"]);
    expect(
      filterProgramStatisticsParticipants(rows, {
        ...everyone,
        query: "işik",
      }).map((row) => row.userId),
    ).toEqual(["student-1"]);
    expect(
      filterProgramStatisticsParticipants(rows, {
        ...everyone,
        query: "zero@example",
      }).map((row) => row.userId),
    ).toEqual(["student-2"]);
  });

  describe("mentoring activity", () => {
    // A peer mentor is also a student: they can take mentoring as well as give it.
    const idleStudent = idleStudentRow({ userId: "idle-student" });
    const takingStudent = studentRow({ userId: "taking-student" });
    const idleMentor = peerMentorRow({
      userId: "idle-mentor",
      mentoring: { sessionsTaken: 0, sessionsGiven: 0 },
    });
    const givingOnlyMentor = peerMentorRow({
      userId: "giving-only-mentor",
      mentoring: { sessionsTaken: 0, sessionsGiven: 2 },
    });
    const takingOnlyMentor = peerMentorRow({
      userId: "taking-only-mentor",
      mentoring: { sessionsTaken: 1, sessionsGiven: 0 },
    });
    const bothMentor = peerMentorRow({
      userId: "both-mentor",
      mentoring: { sessionsTaken: 1, sessionsGiven: 1 },
    });
    const people = [
      idleStudent,
      takingStudent,
      idleMentor,
      givingOnlyMentor,
      takingOnlyMentor,
      bothMentor,
    ];

    function ids(
      activity: ParticipantActivityFilter,
      role = ParticipantRoleFilter.All,
    ) {
      return filterProgramStatisticsParticipants(people, {
        ...everyone,
        role,
        activity,
      }).map((row) => row.userId);
    }

    it("keeps everyone for any activity", () => {
      expect(ids(ParticipantActivityFilter.All)).toHaveLength(people.length);
    });

    it("lists students and peer mentors with no session as a mentee as not taking mentoring", () => {
      expect(ids(ParticipantActivityFilter.NotTaking)).toEqual([
        "idle-student",
        "idle-mentor",
        "giving-only-mentor",
      ]);
    });

    it("lists only peer mentors with no session as a mentor as not giving mentoring", () => {
      expect(ids(ParticipantActivityFilter.NotGiving)).toEqual([
        "idle-mentor",
        "taking-only-mentor",
      ]);
    });

    it("lists people with no session on either side as neither", () => {
      expect(ids(ParticipantActivityFilter.Neither)).toEqual([
        "idle-student",
        "idle-mentor",
      ]);
    });

    it("combines the activity with the role filter", () => {
      expect(
        ids(
          ParticipantActivityFilter.NotTaking,
          ParticipantRoleFilter.Students,
        ),
      ).toEqual(["idle-student"]);
      expect(
        ids(
          ParticipantActivityFilter.NotTaking,
          ParticipantRoleFilter.PeerMentors,
        ),
      ).toEqual(["idle-mentor", "giving-only-mentor"]);
      expect(
        ids(
          ParticipantActivityFilter.NotGiving,
          ParticipantRoleFilter.Students,
        ),
      ).toEqual([]);
    });
  });

  it("turns the chosen pills into the export's query, leaving defaults out", () => {
    expect(
      statisticsExportFilter(
        ParticipantRoleFilter.All,
        ParticipantActivityFilter.All,
      ),
    ).toEqual({});
    expect(
      statisticsExportFilter(
        ParticipantRoleFilter.Students,
        ParticipantActivityFilter.NotTaking,
      ),
    ).toEqual({
      role: ProgramParticipantRole.Student,
      activity: ParticipantActivityFilter.NotTaking,
    });
    expect(
      statisticsExportFilter(
        ParticipantRoleFilter.PeerMentors,
        ParticipantActivityFilter.Neither,
      ),
    ).toEqual({
      role: ProgramParticipantRole.PeerMentor,
      activity: ParticipantActivityFilter.Neither,
    });
    expect(
      statisticsExportFilter(
        ParticipantRoleFilter.PeerMentors,
        ParticipantActivityFilter.All,
      ),
    ).toEqual({ role: ProgramParticipantRole.PeerMentor });
    expect(
      statisticsExportFilter(
        ParticipantRoleFilter.All,
        ParticipantActivityFilter.NotGiving,
      ),
    ).toEqual({ activity: ParticipantActivityFilter.NotGiving });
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
