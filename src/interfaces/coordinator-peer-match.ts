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
  /** The mentor, the mentee or the program's coordinator ended the mentoring, at `endedAt`. */
  ended: boolean;
  endedAt: string | null;
  /** A coordinator paired the two by hand ("Koordinatör eşleştirdi"). */
  matchedByCoordinator: boolean;
  /** The time proposed for the match's session while it waits for both students; null once booked or ended. */
  proposedAt: string | null;
  /** Newest first; empty while no session has been booked. */
  sessions: CoordinatorPeerMatchSession[];
};

/** A student of the program a coordinator may pair (`GET /api/coordinator/peer-matches/candidates`). */
export type PeerHandMatchStudent = {
  id: string;
  fullName: string;
  department: string | null;
  /** Peer matches the student has now. */
  activeMatches: number;
  /** Peer requests the student sent that no mentor answered yet. */
  openRequests: number;
};

/** One of the program's peer mentors, with what "Yeni eşleşme" warns about. */
export type PeerHandMatchMentor = {
  id: string;
  fullName: string;
  department: string | null;
  /** The program's active categories the mentor lists. */
  categories: PeerTopicCategory[];
  /** Null when the mentor set no limit. */
  menteeCapacity: number | null;
  activeMentees: number;
  /** False while the mentor takes no new requests. */
  acceptingRequests: boolean;
};

export type PeerHandMatchCandidates = {
  /** The program's active categories. */
  categories: PeerTopicCategory[];
  students: PeerHandMatchStudent[];
  mentors: PeerHandMatchMentor[];
};

/** `POST /api/coordinator/peer-matches`: the pair, the category and the first session's proposed slot. */
export type CreatePeerHandMatchInput = {
  programId: string;
  studentId: string;
  mentorId: string;
  category: PeerTopicCategory;
  slotId: string;
  note: string | null;
  /** The coordinator confirmed the screen's warnings. */
  override: boolean;
};

export type PeerHandMatchResult = {
  requestId: string;
  proposalId: string;
  proposedAt: string;
};
