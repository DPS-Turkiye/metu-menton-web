import type { CoordinatorPeerMatch } from "@/interfaces/coordinator-peer-match";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/** The peer matches of one program, or of every program whose peer mentoring the coordinator runs. */
export async function getCoordinatorPeerMatches(programId: string | null) {
  return requireSuccess(
    await backendHttp.get<CoordinatorPeerMatch[]>(
      "/api/coordinator/peer-matches",
      { params: programId ? { programId } : undefined },
    ),
  );
}
