import {
  ProgramLifecycle,
  type CoordinatorProgram,
} from "@/interfaces/coordinator-program";
import { ProgramFeature } from "@/interfaces/program";
import {
  PeerSessionState,
  type ProgramPeerSessionPerson,
  type ProgramPeerSessionsFilter,
} from "@/interfaces/program-report";
import { currentMonthRange, isValidDayRange } from "@/lib/coordinator-calendar";
import { isEnumValue } from "@/lib/enum";
import { openFeaturesOf } from "@/lib/program-features";
import { ISO_DAY_PATTERN } from "@/lib/utils";
import {
  DayRangeProblem,
  type PeerSessionsSemester,
} from "@/types/program-peer-sessions";

/** A session state's chip colours, the same wherever a peer session is listed. */
export const PEER_SESSION_STATE_CHIP: Record<PeerSessionState, string> = {
  [PeerSessionState.Planned]: "bg-[#eaf5ff] text-[#1b6fb3]",
  [PeerSessionState.Held]: "bg-[#e8f7ee] text-[#1f7a45]",
  [PeerSessionState.NoShow]: "bg-[#fdecec] text-[#b4282e]",
  [PeerSessionState.Unmarked]: "bg-[#fff4e5] text-[#a35c00]",
  [PeerSessionState.Cancelled]: "bg-[#f1f3f5] text-[#676e78]",
};

/** The filters as query parameters; one left empty is left out, so it matches everyone. */
export function peerSessionsQuery(filter: ProgramPeerSessionsFilter) {
  const query: Record<string, string> = { from: filter.from, to: filter.to };
  if (filter.mentorId) query.mentorId = filter.mentorId;
  if (filter.menteeId) query.menteeId = filter.menteeId;
  if (filter.state) query.state = filter.state;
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
  if (!isValidDayRange(filter)) return DayRangeProblem.EndBeforeStart;
  if (filter.to > aYearAfter(filter.from)) return DayRangeProblem.TooLong;
  return null;
}

/**
 * The semesters whose Görüşmeler the caller may read, latest first. Each semester is a program of its own; one without
 * both dates, or longer than the backend takes, can't be shown whole and is left out.
 */
export function peerSessionsSemesters(
  programs: readonly CoordinatorProgram[],
): PeerSessionsSemester[] {
  return programs
    .filter(
      (program) =>
        program.lifecycle !== ProgramLifecycle.Draft &&
        openFeaturesOf(program).includes(ProgramFeature.PeerMentoring),
    )
    .map((program) => ({
      id: program.id,
      name: program.name,
      from: program.startDate ?? "",
      to: program.endDate ?? "",
    }))
    .filter((semester) => dayRangeProblem(semester) === null)
    .sort((a, b) => b.from.localeCompare(a.from));
}

/** Whether the filter's days are exactly the whole semester. */
export function coversSemester(
  filter: { from: string; to: string },
  semester: PeerSessionsSemester,
) {
  return filter.from === semester.from && filter.to === semester.to;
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

/** Görüşmeler as it opens: this month, everyone, every state. */
export function currentMonthPeerFilter(): ProgramPeerSessionsFilter {
  return { ...currentMonthRange(), mentorId: "", menteeId: "", state: null };
}

const SEARCH_KEYS = ["from", "to", "mentorId", "menteeId", "state", "page"];
const PERSON_ID_PATTERN = /^[\w-]{1,64}$/;

/** The filters and page (counted from 0) as Görüşmeler's address keeps them; page 1 is left out. */
export function peerSessionsSearch(
  filter: ProgramPeerSessionsFilter,
  page: number,
) {
  const params = new URLSearchParams(peerSessionsQuery(filter));
  if (page > 0) params.set("page", String(page + 1));
  return params.toString();
}

/**
 * The filters and page an address asks for. It comes from anyone's link, so each value is checked and one that
 * doesn't hold falls back to `fallback`'s, or to the first page.
 */
export function peerSessionsFromSearch(
  params: Pick<URLSearchParams, "get">,
  fallback: ProgramPeerSessionsFilter,
) {
  const day = (key: "from" | "to") => {
    const value = params.get(key);
    return value !== null && ISO_DAY_PATTERN.test(value)
      ? value
      : fallback[key];
  };
  const person = (key: "mentorId" | "menteeId") => {
    const value = params.get(key);
    return value !== null && PERSON_ID_PATTERN.test(value)
      ? value
      : fallback[key];
  };
  const state = params.get("state");
  const page = Number(params.get("page"));
  const filter: ProgramPeerSessionsFilter = {
    from: day("from"),
    to: day("to"),
    mentorId: person("mentorId"),
    menteeId: person("menteeId"),
    state: isEnumValue(PeerSessionState, state) ? state : fallback.state,
  };
  return { filter, page: Number.isInteger(page) && page > 1 ? page - 1 : 0 };
}

/**
 * Görüşmeler's part of an address, checked, to carry to a page opened from it and back; empty when the address had
 * none, so the way back opens Görüşmeler as it starts.
 */
export function keptPeerSessionsSearch(params: Pick<URLSearchParams, "get">) {
  if (!SEARCH_KEYS.some((key) => params.get(key) !== null)) return "";
  const { filter, page } = peerSessionsFromSearch(
    params,
    currentMonthPeerFilter(),
  );
  return peerSessionsSearch(filter, page);
}

/** `href` with Görüşmeler's search, when there is one. */
export function withPeerSessionsSearch(href: string, search: string) {
  return search ? `${href}?${search}` : href;
}
