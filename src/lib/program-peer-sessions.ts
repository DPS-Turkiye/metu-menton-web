import type { AdminProgram } from "@/interfaces/admin-overview";
import { ProgramFeature, ProgramType } from "@/interfaces/program";
import type { ProgramPeerSessionsFilter } from "@/interfaces/program-report";

/** Whether the program runs peer mentoring, so its report has a Görüşmeler list. */
export function hasPeerSessions(program: AdminProgram | undefined) {
  if (!program) return false;
  return (
    program.type === ProgramType.PeerMentoring ||
    program.features.includes(ProgramFeature.PeerMentoring)
  );
}

/** The filters as query parameters; one left empty is left out, so it matches everyone. */
export function peerSessionsQuery(filter: ProgramPeerSessionsFilter) {
  const query: Record<string, string> = { from: filter.from, to: filter.to };
  if (filter.mentorId) query.mentorId = filter.mentorId;
  if (filter.menteeId) query.menteeId = filter.menteeId;
  if (filter.state) query.status = filter.state;
  return query;
}

/** A day range the backend takes: both days set, the first not after the last. */
export function isValidDayRange(filter: { from: string; to: string }) {
  return Boolean(filter.from && filter.to) && filter.from <= filter.to;
}
