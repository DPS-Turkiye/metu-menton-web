import type {
  CoordinatorPeerMatch,
  CoordinatorPeerMatchSession,
} from "@/interfaces/coordinator-peer-match";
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
    sessions: [peerMatchSession()],
    ...overrides,
  };
}
