import type {
  CoordinatorPeerMatch,
  CoordinatorPeerMatchSession,
  PeerHandMatchMentor,
} from "@/interfaces/coordinator-peer-match";
import type { CoordinatorProgram } from "@/interfaces/coordinator-program";
import {
  PEER_TOPIC_CATEGORIES,
  type PeerTopicCategory,
} from "@/interfaces/peer-mentoring";
import { ProgramFeature, ProgramStatus } from "@/interfaces/program";
import { PeerSessionState } from "@/interfaces/program-report";
import { matchesSearch } from "@/lib/admin-mentorships";
import { openFeaturesOf } from "@/lib/program-features";
import {
  CoordinatorMentorshipsTab,
  HandMatchWarning,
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

function matchesFilter(
  match: CoordinatorPeerMatch,
  filter: PeerMatchFilter,
): boolean {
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

/** The `tab` value of Mentorluklarım's address that opens the Mentorluklar list. */
export const MENTORSHIPS_TAB_PARAM = "mentorships";

/** Mentorluklarım opens on the peer matches. */
export const COORDINATOR_PEER_MATCHES_HREF = "/coordinator/mentorships";

/** The Mentorluklar list's own address, for links about startup mentorships (peer matches are the default tab). */
export const COORDINATOR_MENTORSHIPS_LIST_HREF = `/coordinator/mentorships?tab=${MENTORSHIPS_TAB_PARAM}`;

/** A link to one mentorship, or to the list's tab, opens the Mentorluklar list; otherwise peer matches come first. */
export function initialMentorshipsTab(
  initialSelectedId: string | null,
  tabParam: string | null,
) {
  return initialSelectedId || tabParam === MENTORSHIPS_TAB_PARAM
    ? CoordinatorMentorshipsTab.Mentorships
    : CoordinatorMentorshipsTab.PeerMatches;
}

/** The `filter` value of Mentorluklarım's address that starts the peer matches on the ongoing ones. */
export const ONGOING_FILTER_PARAM = "ongoing";

/** The matches behind the home page's "Aktif mentorluk" number: the ongoing ones, of one program or of all. */
export function ongoingPeerMatchesHref(programId: string | null) {
  const params = new URLSearchParams({ filter: ONGOING_FILTER_PARAM });
  if (programId) params.set("program", programId);
  return `${COORDINATOR_PEER_MATCHES_HREF}?${params}`;
}

/** What the peer matches start with; a missing or unknown filter shows every match, and no program shows all programs. */
export function initialPeerMatchChoice(
  filterParam: string | null,
  programParam: string | null,
) {
  return {
    filter:
      filterParam === ONGOING_FILTER_PARAM
        ? PeerMatchFilter.Ongoing
        : PeerMatchFilter.All,
    programId: programParam || null,
  };
}

/** The programs to pick from: the running ones whose peer mentoring the caller runs, as the backend scopes the list. */
export function peerMatchPrograms(programs: readonly CoordinatorProgram[]) {
  return programs.filter(
    (program) =>
      program.status !== ProgramStatus.Completed &&
      openFeaturesOf(program).includes(ProgramFeature.PeerMentoring),
  );
}

/** The note's limit, as the backend keeps it. */
export const HAND_MATCH_NOTE_MAX = 500;

/** What the coordinator confirms before pairing a student with this mentor on this category; the backend checks the same. */
export function handMatchWarnings(
  mentor: PeerHandMatchMentor | null,
  category: PeerTopicCategory | null,
): HandMatchWarning[] {
  if (!mentor) return [];
  const warnings: HandMatchWarning[] = [];
  if (
    mentor.menteeCapacity !== null &&
    mentor.activeMentees >= mentor.menteeCapacity
  ) {
    warnings.push(HandMatchWarning.Full);
  }
  if (!mentor.acceptingRequests) warnings.push(HandMatchWarning.Paused);
  if (category && !mentor.categories.includes(category)) {
    warnings.push(HandMatchWarning.CategoryNotListed);
  }
  return warnings;
}

const CATEGORY_BY_VALUE = new Map<string, PeerTopicCategory>(
  PEER_TOPIC_CATEGORIES.map((category) => [category, category]),
);

/** A select's value as a category; anything else (the placeholder) is none. */
export function categoryOf(value: string): PeerTopicCategory | null {
  return CATEGORY_BY_VALUE.get(value) ?? null;
}

/** The program's mentors who list the category first, so the likely pick is at the top; each keeps its order. */
export function mentorsForCategory(
  mentors: readonly PeerHandMatchMentor[],
  category: PeerTopicCategory | null,
) {
  if (!category) return [...mentors];
  return [
    ...mentors.filter((mentor) => mentor.categories.includes(category)),
    ...mentors.filter((mentor) => !mentor.categories.includes(category)),
  ];
}
