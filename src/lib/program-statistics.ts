import {
  ParticipantActivityFilter,
  ProgramParticipantRole,
  type ProgramStatisticsMentorLoad,
  type ProgramStatisticsRow,
} from "@/interfaces/program-statistics";
import { foldTurkish } from "@/lib/utils";

export enum ParticipantRoleFilter {
  All = "ALL",
  Students = "STUDENTS",
  PeerMentors = "PEER_MENTORS",
}

function matchesRole(
  role: ProgramParticipantRole,
  filter: ParticipantRoleFilter,
) {
  switch (filter) {
    case ParticipantRoleFilter.All:
      return true;
    case ParticipantRoleFilter.Students:
      return role === ProgramParticipantRole.Student;
    case ParticipantRoleFilter.PeerMentors:
      return role === ProgramParticipantRole.PeerMentor;
  }
}

const ROLE_OF_FILTER: Record<
  ParticipantRoleFilter,
  ProgramParticipantRole | null
> = {
  [ParticipantRoleFilter.All]: null,
  [ParticipantRoleFilter.Students]: ProgramParticipantRole.Student,
  [ParticipantRoleFilter.PeerMentors]: ProgramParticipantRole.PeerMentor,
};

/** The backend's export applies the same rule (`ProgramStatisticsService.matches`); keep the two in step. */
function matchesActivity(
  row: ProgramStatisticsRow,
  filter: ParticipantActivityFilter,
) {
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
    (row.department ? foldTurkish(row.department).includes(needle) : false)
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
): Record<string, string> {
  const params: Record<string, string> = {};
  const backendRole = ROLE_OF_FILTER[role];
  if (backendRole) params.role = backendRole;
  if (activity !== ParticipantActivityFilter.All) params.activity = activity;
  return params;
}

/** True when a peer mentor has set a mentee cap and reached or exceeded it. */
export function isMentorAtCapacity(load: ProgramStatisticsMentorLoad): boolean {
  return (
    load.menteeCapacity !== null && load.activeMentees >= load.menteeCapacity
  );
}
