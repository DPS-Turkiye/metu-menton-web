import {
  ParticipantActivityFilter,
  ProgramParticipantRole,
  type ProgramStatisticsExportFilter,
  type ProgramStatisticsMentorLoad,
  type ProgramStatisticsRow,
} from "@/interfaces/program-statistics";
import { odtuUnitSearchText } from "@/lib/odtu-departments";
import { foldTurkish } from "@/lib/utils";

export enum ParticipantRoleFilter {
  All = "ALL",
  Students = "STUDENTS",
  PeerMentors = "PEER_MENTORS",
}

const ROLE_OF_FILTER: Record<
  ParticipantRoleFilter,
  ProgramParticipantRole | null
> = {
  [ParticipantRoleFilter.All]: null,
  [ParticipantRoleFilter.Students]: ProgramParticipantRole.Student,
  [ParticipantRoleFilter.PeerMentors]: ProgramParticipantRole.PeerMentor,
};

function matchesRole(
  role: ProgramParticipantRole,
  filter: ParticipantRoleFilter,
): boolean {
  const wanted = ROLE_OF_FILTER[filter];
  return wanted === null || role === wanted;
}

/** The backend's export applies the same rule (`ProgramStatisticsService.matches`); keep the two in step. */
function matchesActivity(
  row: ProgramStatisticsRow,
  filter: ParticipantActivityFilter,
): boolean {
  const { sessionsTaken, sessionsGiven } = row.mentoring;
  switch (filter) {
    case ParticipantActivityFilter.All:
      return true;
    case ParticipantActivityFilter.NotTaking:
      return sessionsTaken === 0;
    case ParticipantActivityFilter.NotGiving:
      return (
        row.role === ProgramParticipantRole.PeerMentor && sessionsGiven === 0
      );
    case ParticipantActivityFilter.Neither:
      return sessionsTaken === 0 && sessionsGiven === 0;
  }
}

function matchesQuery(row: ProgramStatisticsRow, needle: string) {
  if (!needle) return true;
  return (
    foldTurkish(row.fullName).includes(needle) ||
    foldTurkish(row.email).includes(needle) ||
    foldTurkish(odtuUnitSearchText(row.department)).includes(needle)
  );
}

/**
 * Filters enrolled program participants by role, mentoring activity and case-insensitive Turkish search on name,
 * email or department.
 */
export function filterProgramStatisticsParticipants(
  rows: readonly ProgramStatisticsRow[],
  filter: {
    query: string;
    role: ParticipantRoleFilter;
    activity: ParticipantActivityFilter;
  },
): ProgramStatisticsRow[] {
  const needle = foldTurkish(filter.query.trim());
  return rows.filter(
    (row) =>
      matchesRole(row.role, filter.role) &&
      matchesActivity(row, filter.activity) &&
      matchesQuery(row, needle),
  );
}

/**
 * The export's query for the pills the coordinator chose, so the file holds the same people. Defaults are left out;
 * the search box stays on screen only.
 */
export function statisticsExportFilter(
  role: ParticipantRoleFilter,
  activity: ParticipantActivityFilter,
): ProgramStatisticsExportFilter {
  const backendRole = ROLE_OF_FILTER[role];
  return {
    ...(backendRole === null ? {} : { role: backendRole }),
    ...(activity === ParticipantActivityFilter.All ? {} : { activity }),
  };
}

/** True when a peer mentor has set a mentee cap and reached or exceeded it. */
export function isMentorAtCapacity(load: ProgramStatisticsMentorLoad): boolean {
  return (
    load.menteeCapacity !== null && load.activeMentees >= load.menteeCapacity
  );
}
