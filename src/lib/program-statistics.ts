import {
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

function matchesQuery(row: ProgramStatisticsRow, needle: string) {
  if (!needle) return true;
  return (
    foldTurkish(row.fullName).includes(needle) ||
    foldTurkish(row.email).includes(needle) ||
    (row.department ? foldTurkish(row.department).includes(needle) : false)
  );
}

/** Filters enrolled program participants by role and case-insensitive Turkish search on name, email or department. */
export function filterProgramStatisticsParticipants(
  rows: readonly ProgramStatisticsRow[],
  filter: { query: string; role: ParticipantRoleFilter },
): ProgramStatisticsRow[] {
  const needle = foldTurkish(filter.query.trim());
  return rows.filter(
    (row) => matchesRole(row.role, filter.role) && matchesQuery(row, needle),
  );
}

/** True when a peer mentor has set a mentee cap and reached or exceeded it. */
export function isMentorAtCapacity(load: ProgramStatisticsMentorLoad): boolean {
  return (
    load.menteeCapacity !== null && load.activeMentees >= load.menteeCapacity
  );
}
