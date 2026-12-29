import { ProgramFeature, ProgramStatus } from "@/interfaces/program";
import type {
  ManagementSummary,
  ManagementSummaryPeriod,
} from "@/interfaces/program-report";
import { openFeaturesOf, programFeaturesOf } from "@/lib/program-features";
import { dayRangeProblem } from "@/lib/program-peer-sessions";
import {
  ChangeDirection,
  SummaryNumber,
  SummaryUnit,
  type DayRange,
  type SummaryChange,
  type SummaryProgramDates,
  type SummaryTile,
} from "@/types/management-summary";

/** Months offered for a program whose start is not set. */
const MONTHS_WITHOUT_START = 12;

/** "2026-12" as a count of months, so months can be stepped over a new year. */
function monthIndex(day: string) {
  return Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
}

function monthOf(index: number) {
  return `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/**
 * The program's months ("2026-12") up to this one, latest first. One that has not begun offers its first month, so
 * the picker is never empty.
 */
export function summaryMonths(program: SummaryProgramDates, today: string) {
  const current = monthIndex(today);
  const end = program.endDate ? monthIndex(program.endDate) : current;
  const last = Math.min(end, current);
  const first = program.startDate
    ? monthIndex(program.startDate)
    : last - MONTHS_WITHOUT_START + 1;
  const count = Math.max(last - first + 1, 1);
  return Array.from({ length: count }, (_, step) =>
    monthOf(first + count - 1 - step),
  );
}

/** The first and last day of a month written "2026-12". */
export function summaryMonthRange(month: string): DayRange {
  const [year, number] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(days)}` };
}

/** The whole semester; null without both dates, or when it is longer than the backend takes. */
export function semesterRange(program: SummaryProgramDates): DayRange | null {
  const range = { from: program.startDate ?? "", to: program.endDate ?? "" };
  return dayRangeProblem(range) === null ? range : null;
}

type SummaryProgram = Parameters<typeof openFeaturesOf>[0] &
  SummaryProgramDates & { status: ProgramStatus };

/** A coordinator's program says which features are theirs (`myFeatures`); an admin's does not, and all are. */
function opensSummary(program: SummaryProgram) {
  const features = program.myFeatures
    ? openFeaturesOf(program)
    : programFeaturesOf(program);
  return features.includes(ProgramFeature.PeerMentoring);
}

/** The programs the home button opens: those whose summary the caller may read, running today. */
export function runningSummaryPrograms<T extends SummaryProgram>(
  programs: readonly T[],
  today: string,
): T[] {
  return programs.filter(
    (program) =>
      program.status === ProgramStatus.Active &&
      opensSummary(program) &&
      (!program.startDate || program.startDate <= today),
  );
}

function toHundredths(value: number) {
  return Math.round(value * 100) / 100;
}

/** Minutes as hours with two decimals, as the report's other tables, so the topics add up to the total (45 min is 0.75). */
export function summaryHours(minutes: number) {
  return toHundredths(minutes / 60);
}

function changeBetween(
  value: number | null,
  before: number | null,
): SummaryChange | null {
  if (value === null || before === null) return null;
  // Rounded as the numbers themselves are: in floating point 4.6 - 4.3 is not quite 0.3.
  const difference = toHundredths(value - before);
  if (difference === 0) return { direction: ChangeDirection.Same, amount: 0 };
  return {
    direction: difference > 0 ? ChangeDirection.Up : ChangeDirection.Down,
    amount: Math.abs(difference),
  };
}

type SummaryRule = {
  id: SummaryNumber;
  unit: SummaryUnit;
  read: (period: ManagementSummaryPeriod) => number | null | undefined;
};

const { Count, Hours, Score, Percent } = SummaryUnit;

const PEER_NUMBERS: readonly SummaryRule[] = [
  {
    id: SummaryNumber.EnrolledStudents,
    unit: Count,
    read: ({ peer }) => peer?.people.enrolledStudents,
  },
  {
    id: SummaryNumber.ActiveStudents,
    unit: Count,
    read: ({ peer }) => peer?.people.activeStudents,
  },
  {
    id: SummaryNumber.PeerMentors,
    unit: Count,
    read: ({ peer }) => peer?.people.peerMentors,
  },
  {
    id: SummaryNumber.MentorsWithSession,
    unit: Count,
    read: ({ peer }) => peer?.people.mentorsWithSession,
  },
  {
    id: SummaryNumber.ActiveMatches,
    unit: Count,
    read: ({ peer }) => peer?.activeMatches,
  },
  {
    id: SummaryNumber.SessionsHeld,
    unit: Count,
    read: ({ peer }) => peer?.sessions.held,
  },
  {
    id: SummaryNumber.SessionHours,
    unit: Hours,
    read: ({ peer }) => peer && summaryHours(peer.sessions.heldMinutes),
  },
  {
    id: SummaryNumber.Rating,
    unit: Score,
    read: ({ peer }) => peer?.rating.average,
  },
  {
    id: SummaryNumber.Cancelled,
    unit: Count,
    read: ({ peer }) => peer?.sessions.cancelled,
  },
  {
    id: SummaryNumber.NoShow,
    unit: Count,
    read: ({ peer }) => peer?.sessions.noShow,
  },
  {
    id: SummaryNumber.NotMarked,
    unit: Count,
    read: ({ peer }) => peer?.sessions.notMarked,
  },
  {
    id: SummaryNumber.Attendance,
    unit: Percent,
    read: ({ peer }) => peer?.attendance.rate,
  },
  {
    id: SummaryNumber.NewPeerMentors,
    unit: Count,
    read: ({ peer }) => peer?.people.newPeerMentors,
  },
  {
    id: SummaryNumber.Badges,
    unit: Count,
    read: ({ peer }) => peer?.people.badgesEarned,
  },
];

const ISKUR_NUMBERS: readonly SummaryRule[] = [
  {
    id: SummaryNumber.TeamHours,
    unit: Hours,
    read: ({ iskur }) => iskur?.hours && summaryHours(iskur.hours.minutes),
  },
  {
    id: SummaryNumber.WeeklyLogs,
    unit: Count,
    read: ({ iskur }) => iskur?.logs?.sent,
  },
];

function tilesOf(
  rules: readonly SummaryRule[],
  { period, previous }: ManagementSummary,
): SummaryTile[] {
  return rules.map(({ id, unit, read }) => {
    const value = read(period) ?? null;
    const before = previous ? (read(previous) ?? null) : null;
    return { id, unit, value, change: changeBetween(value, before) };
  });
}

export function peerTiles(summary: ManagementSummary) {
  return tilesOf(PEER_NUMBERS, summary);
}

export function iskurTiles(summary: ManagementSummary) {
  return tilesOf(ISKUR_NUMBERS, summary);
}
