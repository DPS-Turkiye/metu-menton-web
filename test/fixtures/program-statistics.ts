import {
  ProgramParticipantRole,
  type ProgramStatistics,
  type ProgramStatisticsRow,
} from "@/interfaces/program-statistics";

export function studentRow(
  overrides: Partial<ProgramStatisticsRow> = {},
): ProgramStatisticsRow {
  return {
    userId: "student-1",
    fullName: "Öğrenci Alpha",
    email: "alpha@example.invalid",
    department: "Fizik",
    role: ProgramParticipantRole.Student,
    requests: { sent: 3, accepted: 1, declined: 1, open: 1, handMatched: 2 },
    sessions: { scheduled: 1, held: 2, cancelled: 1, minutes: 90 },
    mentoring: { sessionsTaken: 3, sessionsGiven: 0 },
    lastSessionAt: "2026-12-09T11:30:00Z",
    mentorLoad: null,
    ...overrides,
  };
}

export function idleStudentRow(
  overrides: Partial<ProgramStatisticsRow> = {},
): ProgramStatisticsRow {
  return {
    userId: "student-2",
    fullName: "Öğrenci Zero",
    email: "zero@example.invalid",
    department: null,
    role: ProgramParticipantRole.Student,
    requests: { sent: 0, accepted: 0, declined: 0, open: 0, handMatched: 0 },
    sessions: { scheduled: 0, held: 0, cancelled: 0, minutes: 0 },
    mentoring: { sessionsTaken: 0, sessionsGiven: 0 },
    lastSessionAt: null,
    mentorLoad: null,
    ...overrides,
  };
}

export function peerMentorRow(
  overrides: Partial<ProgramStatisticsRow> = {},
): ProgramStatisticsRow {
  return {
    userId: "mentor-1",
    fullName: "Mentor Beta",
    email: "beta@example.invalid",
    department: "Bilgisayar Mühendisliği",
    role: ProgramParticipantRole.PeerMentor,
    requests: { sent: 0, accepted: 0, declined: 0, open: 0, handMatched: 0 },
    sessions: { scheduled: 1, held: 2, cancelled: 1, minutes: 90 },
    mentoring: { sessionsTaken: 0, sessionsGiven: 4 },
    lastSessionAt: "2026-12-09T11:30:00Z",
    mentorLoad: {
      activeMentees: 2,
      menteeCapacity: 4,
      openIncomingRequests: 1,
      acceptingRequests: true,
    },
    ...overrides,
  };
}

export function programStatisticsFixture(
  overrides: Partial<ProgramStatistics> = {},
): ProgramStatistics {
  return {
    programId: "program-1",
    summary: {
      totalParticipants: 3,
      studentCount: 2,
      peerMentorCount: 1,
      requestsSent: 3,
      requestsAccepted: 1,
      requestsDeclined: 1,
      requestsOpen: 1,
      requestsHandMatched: 2,
      sessionsScheduled: 1,
      sessionsHeld: 2,
      sessionsCancelled: 1,
      totalMinutes: 90,
    },
    participants: [peerMentorRow(), studentRow(), idleStudentRow()],
    ...overrides,
  };
}
