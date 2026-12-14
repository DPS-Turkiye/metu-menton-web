import type {
  CoordinatorPeerMatch,
  CreatePeerHandMatchInput,
  PeerHandMatchCandidates,
  PeerHandMatchResult,
} from "@/interfaces/coordinator-peer-match";
import type { MentorAvailabilitySlot } from "@/interfaces/mentor";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const BASE = "/api/coordinator/peer-matches";

/** The peer matches of one program, or of every program whose peer mentoring the coordinator runs. */
export async function getCoordinatorPeerMatches(programId: string | null) {
  return requireSuccess(
    await backendHttp.get<CoordinatorPeerMatch[]>(BASE, {
      params: programId ? { programId } : undefined,
    }),
  );
}

/** The program's students and peer mentors "Yeni eşleşme" picks from. */
export async function getPeerHandMatchCandidates(programId: string) {
  return requireSuccess(
    await backendHttp.get<PeerHandMatchCandidates>(`${BASE}/candidates`, {
      params: { programId },
    }),
  );
}

/** The mentor's times the two may meet in: free for the mentor and clear of either student's sessions. */
export async function getPeerHandMatchSlots(
  programId: string,
  mentorId: string,
  studentId: string,
) {
  return requireSuccess(
    await backendHttp.get<MentorAvailabilitySlot[]>(`${BASE}/slots`, {
      params: { programId, mentorId, studentId },
    }),
  );
}

/** Pairs the two and proposes the first session's time to both. */
export async function createPeerHandMatch(input: CreatePeerHandMatchInput) {
  return requireSuccess(
    await backendHttp.post<PeerHandMatchResult>(BASE, input),
  );
}

/** Ends a peer match of the coordinator's program; both students hear it. */
export async function endPeerMatch(requestId: string, reason: string) {
  requireSuccess(
    await backendHttp.post(`${BASE}/${encodeURIComponent(requestId)}/end`, {
      reason: reason.trim() || null,
    }),
  );
}
