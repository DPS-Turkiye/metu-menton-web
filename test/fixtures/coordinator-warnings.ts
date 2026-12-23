import {
  CoordinatorWarningKind,
  type CoordinatorWarning,
} from "@/interfaces/coordinator-warning";

export function createCoordinatorWarning(
  overrides: Partial<CoordinatorWarning> = {},
): CoordinatorWarning {
  return {
    kind: CoordinatorWarningKind.InactiveStudent,
    programId: "p1",
    programName: "İŞKUR Güz 2026",
    subjectKey: "student-1",
    person: { id: "student-1", fullName: "Zeynep Kaya" },
    threshold: 14,
    days: 16,
    count: 0,
    weekStart: null,
    loggedMinutes: 0,
    targetMinutes: 0,
    relatedName: null,
    teamName: null,
    ...overrides,
  };
}
