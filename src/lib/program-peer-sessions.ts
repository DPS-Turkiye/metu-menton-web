import type { AdminProgram } from "@/interfaces/admin-overview";
import { ProgramFeature, ProgramType } from "@/interfaces/program";
import type {
  ProgramPeerSessionPerson,
  ProgramPeerSessionsFilter,
} from "@/interfaces/program-report";
import { DayRangeProblem } from "@/types/program-peer-sessions";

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

/** The same day a year on, as the backend's limit counts it (ISO days compare as text). */
function aYearAfter(day: string) {
  const [year, rest] = [day.slice(0, 4), day.slice(4)];
  return `${String(Number(year) + 1)}${rest}`;
}

/**
 * What keeps the backend from taking a day range: a day left empty, the end before the start, or more than a year,
 * which it refuses since every page loads the whole range. Null when it takes it.
 */
export function dayRangeProblem(filter: {
  from: string;
  to: string;
}): DayRangeProblem | null {
  if (!filter.from || !filter.to) return DayRangeProblem.Missing;
  if (filter.from > filter.to) return DayRangeProblem.EndBeforeStart;
  if (filter.to > aYearAfter(filter.from)) return DayRangeProblem.TooLong;
  return null;
}

/**
 * The filter without a mentor or mentee who is not among the new days' choices. The list would show "Herkes" while
 * the rows and the file are still filtered by them; the same object comes back when nothing changes.
 */
export function withoutMissingPeople(
  filter: ProgramPeerSessionsFilter,
  mentors: readonly ProgramPeerSessionPerson[],
  mentees: readonly ProgramPeerSessionPerson[],
): ProgramPeerSessionsFilter {
  const keepsMentor =
    !filter.mentorId || mentors.some((person) => person.id === filter.mentorId);
  const keepsMentee =
    !filter.menteeId || mentees.some((person) => person.id === filter.menteeId);
  if (keepsMentor && keepsMentee) return filter;
  const kept = { ...filter };
  if (!keepsMentor) kept.mentorId = "";
  if (!keepsMentee) kept.menteeId = "";
  return kept;
}
