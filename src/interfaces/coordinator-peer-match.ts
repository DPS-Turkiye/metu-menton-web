import type { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import type { PeerMeetingFormat } from "@/interfaces/peer-reports";
import type {
  PeerSessionState,
  ProgramPeerSessionPerson,
} from "@/interfaces/program-report";

/** A session booked on a peer match, in the state the program report's Görüşmeler list gives it. */
export type CoordinatorPeerMatchSession = {
  meetingId: string;
  scheduledAt: string;
  durationMinutes: number;
  state: PeerSessionState;
};

/**
 * One peer match of Mentorluklarım (`GET /api/coordinator/peer-matches`): a peer request the mentor accepted. No free
 * text of either student is in it.
 */
export type CoordinatorPeerMatch = {
  requestId: string;
  programId: string;
  programName: string;
  mentor: ProgramPeerSessionPerson;
  mentee: ProgramPeerSessionPerson;
  category: PeerTopicCategory | null;
  format: PeerMeetingFormat | null;
  matchedAt: string | null;
  /** The mentor or the mentee ended the mentoring, at `endedAt`. */
  ended: boolean;
  endedAt: string | null;
  /** Newest first; empty while no session has been booked. */
  sessions: CoordinatorPeerMatchSession[];
};
