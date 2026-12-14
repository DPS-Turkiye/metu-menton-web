import type {
  CoordinatorPeerMatch,
  CoordinatorPeerMatchSession,
  PeerHandMatchCandidates,
  PeerHandMatchMentor,
  PeerHandMatchStudent,
} from "@/interfaces/coordinator-peer-match";
import type { MentorAvailabilitySlot } from "@/interfaces/mentor";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { PeerSessionState } from "@/interfaces/program-report";

export function peerMatchSession(
  overrides: Partial<CoordinatorPeerMatchSession> = {},
): CoordinatorPeerMatchSession {
  return {
    meetingId: "meeting-1",
    scheduledAt: "2026-12-16T11:00:00Z",
    durationMinutes: 45,
    state: PeerSessionState.Planned,
    ...overrides,
  };
}

export function coordinatorPeerMatch(
  overrides: Partial<CoordinatorPeerMatch> = {},
): CoordinatorPeerMatch {
  return {
    requestId: "request-1",
    programId: "program-peer",
    programName: "İŞKUR Güz 2026",
    mentor: { id: "mentor-1", name: "Mert Demir" },
    mentee: { id: "mentee-1", name: "Ayşe Yıldız" },
    category: PeerTopicCategory.CareerInternship,
    format: PeerMeetingFormat.Online,
    matchedAt: "2026-12-01T09:00:00Z",
    ended: false,
    endedAt: null,
    matchedByCoordinator: false,
    proposedAt: null,
    sessions: [peerMatchSession()],
    ...overrides,
  };
}

export function handMatchStudent(
  overrides: Partial<PeerHandMatchStudent> = {},
): PeerHandMatchStudent {
  return {
    id: "student-1",
    fullName: "Ayşe Yıldız",
    department: "Bilgisayar Mühendisliği",
    activeMatches: 0,
    openRequests: 1,
    ...overrides,
  };
}

export function handMatchMentor(
  overrides: Partial<PeerHandMatchMentor> = {},
): PeerHandMatchMentor {
  return {
    id: "mentor-1",
    fullName: "Mert Demir",
    department: "Endüstri Mühendisliği",
    categories: [PeerTopicCategory.CareerInternship],
    menteeCapacity: 3,
    activeMentees: 1,
    acceptingRequests: true,
    ...overrides,
  };
}

export function handMatchCandidates(
  overrides: Partial<PeerHandMatchCandidates> = {},
): PeerHandMatchCandidates {
  return {
    categories: [
      PeerTopicCategory.CareerInternship,
      PeerTopicCategory.AcademicDevelopment,
    ],
    students: [handMatchStudent()],
    mentors: [handMatchMentor()],
    ...overrides,
  };
}

export function handMatchSlot(
  overrides: Partial<MentorAvailabilitySlot> = {},
): MentorAvailabilitySlot {
  return {
    id: "slot-1",
    startsAt: "2026-12-20T09:00:00Z",
    durationMinutes: 45,
    booked: false,
    ...overrides,
  };
}
