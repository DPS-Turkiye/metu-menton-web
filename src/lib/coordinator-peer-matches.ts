import type {
  CoordinatorPeerMatch,
  CoordinatorPeerMatchSession,
} from "@/interfaces/coordinator-peer-match";
import type { CoordinatorProgram } from "@/interfaces/coordinator-program";
import { ProgramFeature } from "@/interfaces/program";
import { PeerSessionState } from "@/interfaces/program-report";
import { matchesSearch } from "@/lib/admin-mentorships";
import { openFeaturesOf } from "@/lib/program-features";
import {
  CoordinatorMentorshipsTab,
  PeerMatchFilter,
  PeerMatchSessionKind,
} from "@/types/coordinator-peer-matches";

/** What a peer match's row shows for its sessions. */
export type PeerMatchSessionSummary =
  | { kind: PeerMatchSessionKind.Next; session: CoordinatorPeerMatchSession }
  | { kind: PeerMatchSessionKind.Last; session: CoordinatorPeerMatchSession }
  | { kind: PeerMatchSessionKind.None };

const byTime = (
  a: CoordinatorPeerMatchSession,
  b: CoordinatorPeerMatchSession,
) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);

/** The soonest planned session; else the newest of the others, whatever its state; else none booked yet. */
export function peerMatchSessionSummary(
  match: CoordinatorPeerMatch,
): PeerMatchSessionSummary {
  const planned = match.sessions
    .filter((session) => session.state === PeerSessionState.Planned)
    .sort(byTime);
  const next = planned[0];
  if (next) return { kind: PeerMatchSessionKind.Next, session: next };
  const last = match.sessions.toSorted(byTime).at(-1);
  if (last) return { kind: PeerMatchSessionKind.Last, session: last };
  return { kind: PeerMatchSessionKind.None };
}

function matchesFilter(match: CoordinatorPeerMatch, filter: PeerMatchFilter) {
  switch (filter) {
    case PeerMatchFilter.All:
      return true;
    case PeerMatchFilter.Ongoing:
      return !match.ended;
    case PeerMatchFilter.Ended:
      return match.ended;
  }
}

/** How many matches each filter pill would show. */
export function peerMatchFilterCounts(
  matches: readonly CoordinatorPeerMatch[],
): Record<PeerMatchFilter, number> {
  const ended = matches.filter((match) => match.ended).length;
  return {
    [PeerMatchFilter.All]: matches.length,
    [PeerMatchFilter.Ongoing]: matches.length - ended,
    [PeerMatchFilter.Ended]: ended,
  };
}

/** The matches of the chosen filter whose mentor or mentee name holds the search text. */
export function filterPeerMatches(
  matches: readonly CoordinatorPeerMatch[],
  { filter, search }: { filter: PeerMatchFilter; search: string },
) {
  const needle = search.trim();
  return matches.filter(
    (match) =>
      matchesFilter(match, filter) &&
      (!needle ||
        matchesSearch([match.mentor.name, match.mentee.name], needle)),
  );
}

/** A link to one mentorship opens its own tab; otherwise peer matches come first. */
export function initialMentorshipsTab(initialSelectedId: string | null) {
  return initialSelectedId
    ? CoordinatorMentorshipsTab.Mentorships
    : CoordinatorMentorshipsTab.PeerMatches;
}

/** The programs to pick from: the ones whose peer mentoring the caller runs, as the backend scopes the list. */
export function peerMatchPrograms(programs: readonly CoordinatorProgram[]) {
  return programs.filter((program) =>
    openFeaturesOf(program).includes(ProgramFeature.PeerMentoring),
  );
}
