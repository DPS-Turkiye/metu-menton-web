import {
  CoordinatorWarningKind,
  type CoordinatorWarning,
} from "@/interfaces/coordinator-warning";

/** The order of the warning groups on the coordinator home. */
export const COORDINATOR_WARNING_KINDS = [
  CoordinatorWarningKind.InactiveStudent,
  CoordinatorWarningKind.NoShow,
  CoordinatorWarningKind.IskurHoursBehind,
  CoordinatorWarningKind.UnansweredMessage,
] as const;

export type CoordinatorWarningGroup = {
  kind: CoordinatorWarningKind;
  warnings: CoordinatorWarning[];
};

/** The non-empty groups, in the home's order, each keeping the backend's order within it. */
export function groupWarnings(
  warnings: readonly CoordinatorWarning[],
): CoordinatorWarningGroup[] {
  return COORDINATOR_WARNING_KINDS.map((kind) => ({
    kind,
    warnings: warnings.filter((warning) => warning.kind === kind),
  })).filter((group) => group.warnings.length > 0);
}

/** One warning's identity for keys and for the line being handled. */
export function warningKey(warning: CoordinatorWarning) {
  return `${warning.programId}|${warning.kind}|${warning.subjectKey}`;
}

/** Mesajlar, opening (or starting) the thread with the warning's person in its program. */
export function warningMessageHref(warning: CoordinatorWarning) {
  return `/coordinator/messages?program=${encodeURIComponent(warning.programId)}&student=${encodeURIComponent(warning.person.id)}`;
}

/** Minutes as hours with at most one decimal: 330 → 5.5. */
export function minutesAsHours(minutes: number) {
  return Math.round(minutes / 6) / 10;
}

/** Whether the lines come from more than one program, so each names its own. */
export function spansPrograms(warnings: readonly CoordinatorWarning[]) {
  return new Set(warnings.map((warning) => warning.programId)).size > 1;
}
