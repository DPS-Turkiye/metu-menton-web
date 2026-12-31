import {
  ProgramEventKind,
  ProgramLifecycle,
  type CoordinatorPeerDetail,
  type CoordinatorProgram,
  type CoordinatorProgramDetail,
  type ProgramPhase,
} from "@/interfaces/coordinator-program";
import { ProgramStatus, ProgramType } from "@/interfaces/program";

export function phase(
  id: string,
  name: string,
  position: number,
): ProgramPhase {
  return { id, name, position, startDate: null, endDate: null };
}

export function coordinatorProgram(
  overrides: Partial<CoordinatorProgram> = {},
): CoordinatorProgram {
  return {
    id: "program-1",
    name: "METU Stars 2026",
    status: ProgramStatus.Active,
    lifecycle: ProgramLifecycle.Active,
    type: ProgramType.StartupMentoring,
    features: [],
    myFeatures: [],
    description: null,
    startDate: "2026-02-01",
    endDate: "2026-12-10",
    coordinatorId: "coordinator-1",
    coordinatorName: "Elif Demir",
    teamCount: 42,
    mentorCount: 28,
    pendingMentorCount: 3,
    activeMentorshipCount: 64,
    riskyMentorshipCount: 6,
    awaitingMatchCount: 5,
    oldestAwaitingMatchDays: 4,
    currentPhase: null,
    phases: [],
    currentWeek: 6,
    totalWeeks: 16,
    ...overrides,
  };
}

export function coordinatorProgramDetail(
  overrides: Partial<CoordinatorProgramDetail> = {},
): CoordinatorProgramDetail {
  return {
    program: coordinatorProgram({
      phases: [
        phase("phase-1", "Başvuru", 0),
        phase("phase-2", "Mentorluk dönemi", 1),
        phase("phase-3", "Demo Day", 2),
      ],
      currentPhase: phase("phase-2", "Mentorluk dönemi", 1),
      currentWeek: 6,
      totalWeeks: 16,
    }),
    rules: {
      meetingFrequencyDays: 14,
      staleAfterDays: 14,
      meetingNoteRequired: true,
      autoMatchSuggestions: true,
      defaultMentorCapacity: 4,
      communicationGapDays: 14,
      bottleneckFlagDays: 21,
      eligibleEmailDomain: null,
      rosterOnly: false,
      individualMentees: false,
      inactiveAfterDays: 14,
      iskurHoursMinPercent: 80,
      unansweredMessageDays: 3,
    },
    health: {
      healthy: 48,
      followUp: 10,
      risky: 6,
      riskyTopics: [{ title: "Pazarlama stratejisi", teams: 5 }],
    },
    awaitingTeams: [{ organizationId: "org-9", name: "Terra", waitingDays: 4 }],
    upcomingEvents: [
      {
        id: "event-1",
        programId: "program-1",
        title: "Ara rapor teslimi",
        kind: ProgramEventKind.Deadline,
        startsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
        endsAt: null,
        description: "28/42 takım teslim etti",
      },
    ],
    teams: { mentored: 36, awaitingMatch: 5 },
    mentors: { withCapacity: 22, full: 4, idle: 2, pending: 5 },
    coordinators: [
      {
        id: "coordinator-1",
        fullName: "Elif Demir",
        owner: true,
        features: [],
      },
      {
        id: "coordinator-2",
        fullName: "Burcu Şen",
        owner: false,
        features: [],
      },
    ],
    missingNoteMeetings: 4,
    pendingApprovalCount: 6,
    syllabus: null,
    peer: null,
    ...overrides,
  };
}

/** A running peer program's side of Genel Bakış: 9 matches, of which 6 on track, 1 without a session, 2 stale. */
export function coordinatorPeerDetail(
  overrides: Partial<CoordinatorPeerDetail> = {},
): CoordinatorPeerDetail {
  return {
    activeMatches: 9,
    onTrack: 6,
    unscheduledNotStale: 1,
    stale: 2,
    studentsMatched: 8,
    studentsWaiting: 3,
    mentorsWithMatches: 5,
    mentorsWithoutMatches: 2,
    reportsToReview: 4,
    unscheduled: 2,
    waitingRequests: 1,
    requestsOpen: null,
    nextReportDue: new Date(Date.now() + 86_400_000).toISOString(),
    ...overrides,
  };
}
