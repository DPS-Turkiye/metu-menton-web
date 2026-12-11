import {
  IskurAnnouncementMail,
  IskurAnnouncementState,
  IskurPlacementStatus,
  IskurTeamRole,
  type IskurPlacement,
  type IskurPlacementInput,
  type IskurScopeInput,
  type IskurTeam,
  type IskurUnit,
  type IskurWorkspace,
} from "@/interfaces/iskur-workspace";
import {
  IskurDialogKind,
  IskurFormProblem,
  type IskurAnnouncementAudience,
  type IskurDialog,
  type IskurPlacementForm,
  type IskurPlacementPreference,
  type IskurPlacementPrefill,
} from "@/types/iskur-workspace";

/** The org chart's team: two planned leaders and seven members; up to three leaders are allowed with a warning. */
export const ISKUR_TEAM_SIZE = 9;
export const ISKUR_TEAM_LEADERS = 2;
export const ISKUR_MAX_LEADERS = 3;
export const ISKUR_WEEKLY_DAYS = [1, 2, 3] as const;
/** The dialog's role choices, member first. */
export const ISKUR_ROLES = [
  IskurTeamRole.Member,
  IskurTeamRole.Leader,
] as const;
/** The longest unit or team name the backend keeps. */
export const ISKUR_NAME_MAX = 80;
/** Whole or half hours, with a dot or a Turkish comma: "2", "1,5", "0.5". */
const HOURS_PATTERN = /^\d+([.,]\d+)?$/;
/** One work day is 7.5 hours. */
export const ISKUR_MINUTES_PER_DAY = 450;
const MENTORING_STEP_MINUTES = 30;
/** The rules frame's default mentoring share (about 27 %): 2, 4 and 6 hours for 1, 2 and 3 days. */
const DEFAULT_MENTORING_MINUTES: Record<number, number> = {
  1: 120,
  2: 240,
  3: 360,
};

export function defaultMentoringMinutes(days: number): number | null {
  return DEFAULT_MENTORING_MINUTES[days] ?? null;
}

export function minutesToHours(minutes: number) {
  return minutes / 60;
}

export function findPlacement(
  workspace: IskurWorkspace,
  userId: string,
): IskurPlacement | null {
  for (const unit of workspace.units) {
    for (const team of unit.teams) {
      const found = team.people.find((person) => person.userId === userId);
      if (found) return found;
    }
  }
  return null;
}

/** The team's leaders by id, for "Üye · lideri Ayşe" on a member's row. */
export function leaderNames(team: IskurTeam) {
  return new Map(
    team.people
      .filter((person) => person.role === IskurTeamRole.Leader)
      .map((leader) => [leader.userId, leader.fullName]),
  );
}

export function teamLeaders(workspace: IskurWorkspace, teamId: string) {
  return workspace.units
    .flatMap((unit) => unit.teams)
    .filter((team) => team.id === teamId)
    .flatMap((team) => team.people)
    .filter((person) => person.role === IskurTeamRole.Leader);
}

function placementsIn(workspace: IskurWorkspace, scope: IskurScopeInput) {
  return workspace.units
    .filter((unit) => scope.unitId == null || unit.id === scope.unitId)
    .flatMap((unit) => unit.teams)
    .filter((team) => scope.teamId == null || team.id === scope.teamId)
    .flatMap((team) => team.people);
}

/** How many provisional placements "Atamayı kesinleştir" would make final in this scope. */
export function provisionalCount(
  workspace: IskurWorkspace,
  scope: IskurScopeInput,
) {
  return placementsIn(workspace, scope).filter(
    (person) => person.status === IskurPlacementStatus.Provisional,
  ).length;
}

/** Who "Ekipleri duyur" would tell in this scope, as the backend decides it. */
export function announcementAudience(
  workspace: IskurWorkspace,
  scope: IskurScopeInput,
): IskurAnnouncementAudience {
  const people = placementsIn(workspace, scope);
  const changed = people.filter(
    (person) =>
      person.announcement?.state === IskurAnnouncementState.TeamChanged,
  );
  const due = people.filter(
    (person) => person.announcement?.state === IskurAnnouncementState.NotTold,
  );
  // The backend leaves out a leader who is no longer an intern of the program, so that message names none either.
  const gone = new Set(
    placementsIn(workspace, { teamId: null, unitId: null })
      .filter(
        (person) =>
          person.announcement?.state === IskurAnnouncementState.NotAnIntern,
      )
      .map((person) => person.userId),
  );
  return {
    count: due.length + changed.length,
    changed: changed.length,
    withoutLeader: [...due, ...changed]
      .filter(
        (person) =>
          person.role === IskurTeamRole.Member &&
          (person.leaderId == null || gone.has(person.leaderId)),
      )
      .map((person) => person.fullName),
  };
}

/** The whole program's announcement line: who is still to be told, and the e-mails on their way or lost. */
export function announcementTotals(workspace: IskurWorkspace) {
  const everyone = { teamId: null, unitId: null };
  const mails = placementsIn(workspace, everyone).map(
    (person) => person.announcement?.mail,
  );
  return {
    due: announcementAudience(workspace, everyone).count,
    waiting: mails.filter((mail) => mail === IskurAnnouncementMail.Waiting)
      .length,
    failed: mails.filter((mail) => mail === IskurAnnouncementMail.Failed)
      .length,
  };
}

/**
 * The team to suggest from a sent form: the chosen unit with the highest skill score (ties in screen order), then its
 * first team with room (for a would-be leader, preferring fewer than two leaders first, then below the three-leader
 * cap; if no team with room can take a leader, falling back to a full team below two then below three leaders), else
 * its first team. Null when no chosen unit has a team.
 */
export function suggestedTeamId(
  workspace: IskurWorkspace,
  preference: IskurPlacementPreference,
): string | null {
  const scores = preference.unitScores;
  let best: IskurUnit | null = null;
  for (const unit of workspace.units) {
    const score = scores[unit.id];
    if (score == null || unit.teams.length === 0) continue;
    if (!best || score > (scores[best.id] ?? 0)) best = unit;
  }
  if (!best) return null;
  const hasRoom = (team: IskurTeam) => team.people.length < ISKUR_TEAM_SIZE;
  const leaderCount = (team: IskurTeam) =>
    team.people.filter((person) => person.role === IskurTeamRole.Leader).length;
  const needsLeader = (team: IskurTeam) =>
    leaderCount(team) < ISKUR_TEAM_LEADERS;
  const canTakeLeader = (team: IskurTeam) =>
    leaderCount(team) < ISKUR_MAX_LEADERS;
  const team =
    (preference.wantsLeadership
      ? (best.teams.find((item) => needsLeader(item) && hasRoom(item)) ??
        best.teams.find((item) => canTakeLeader(item) && hasRoom(item)) ??
        best.teams.find(needsLeader) ??
        best.teams.find(canTakeLeader))
      : undefined) ??
    best.teams.find(hasRoom) ??
    best.teams[0];
  return team?.id ?? null;
}

/** What a new placement takes from the intern's sent form; null without one. */
export function placementPrefill(
  workspace: IskurWorkspace,
  preference: IskurPlacementPreference | null,
): IskurPlacementPrefill | null {
  if (!preference) return null;
  return {
    teamId: suggestedTeamId(workspace, preference),
    role: preference.wantsLeadership
      ? IskurTeamRole.Leader
      : IskurTeamRole.Member,
    weeklyDays: preference.weeklyDays,
  };
}

/**
 * The dialog's starting values: the person's placement, or for someone new what their sent form suggests, falling
 * back to the first team, Üye and unknown days.
 */
export function placementForm(
  workspace: IskurWorkspace,
  placement: IskurPlacement | null,
  prefill: IskurPlacementPrefill | null = null,
): IskurPlacementForm {
  if (placement) {
    const split = placement.split;
    return {
      teamId: placement.teamId,
      role: placement.role,
      leaderId: placement.leaderId,
      weeklyDays: placement.weeklyDays,
      mentoringHours:
        split && !split.mentoringIsDefault
          ? String(minutesToHours(split.mentoringMinutes))
          : "",
    };
  }
  return {
    teamId:
      prefill?.teamId ??
      workspace.units.flatMap((unit) => unit.teams)[0]?.id ??
      "",
    role: prefill?.role ?? IskurTeamRole.Member,
    leaderId: null,
    weeklyDays: prefill?.weeklyDays ?? null,
    mentoringHours: "",
  };
}

/** Which dialog fields still hold what the form gave them, for the "Başvurudan" hints. */
export function prefilledFields(
  form: IskurPlacementForm,
  prefill: IskurPlacementPrefill | null,
) {
  return {
    team: prefill?.teamId != null && form.teamId === prefill.teamId,
    role: form.role === prefill?.role,
    weeklyDays:
      prefill?.weeklyDays != null && form.weeklyDays === prefill.weeklyDays,
  };
}

/** Typed mentoring hours as minutes for a week of {@link weeklyDays} days: half-hour steps that fit the week. */
export function mentoringMinutesOf(
  typed: string,
  weeklyDays: number | null,
): { ok: true; minutes: number } | { ok: false; problem: IskurFormProblem } {
  if (!HOURS_PATTERN.test(typed)) {
    return { ok: false, problem: IskurFormProblem.MentoringStep };
  }
  const hours = Number(typed.replace(",", "."));
  const minutes = Math.round(hours * 60);
  if (
    Math.abs(hours * 60 - minutes) > 1e-9 ||
    minutes % MENTORING_STEP_MINUTES !== 0
  ) {
    return { ok: false, problem: IskurFormProblem.MentoringStep };
  }
  if (weeklyDays == null) {
    return { ok: false, problem: IskurFormProblem.MentoringNeedsDays };
  }
  if (minutes > weeklyDays * ISKUR_MINUTES_PER_DAY) {
    return { ok: false, problem: IskurFormProblem.MentoringTooMuch };
  }
  return { ok: true, minutes };
}

/**
 * The request for the dialog's values, or why it cannot go yet. Blank mentoring hours keep the default share; typed
 * hours need the work days, come in half-hour steps and fit the week.
 */
export function placementInput(
  form: IskurPlacementForm,
):
  | { ok: true; input: IskurPlacementInput }
  | { ok: false; problem: IskurFormProblem } {
  if (!form.teamId) return { ok: false, problem: IskurFormProblem.NoTeam };
  const typed = form.mentoringHours.trim();
  let mentoringMinutes: number | null = null;
  if (typed) {
    const parsed = mentoringMinutesOf(typed, form.weeklyDays);
    if (!parsed.ok) return parsed;
    mentoringMinutes = parsed.minutes;
  }
  return {
    ok: true,
    input: {
      teamId: form.teamId,
      role: form.role,
      leaderId: form.role === IskurTeamRole.Leader ? null : form.leaderId,
      weeklyDays: form.weeklyDays,
      mentoringMinutes,
    },
  };
}

/** The message keys of a confirm dialog, and whether its action deletes something. */
export type IskurConfirmTitle =
  "finalizeTitle" | "finalizeAllTitle" | "deleteUnitTitle" | "deleteTeamTitle";

export function confirmCopy(dialog: IskurDialog): {
  title: IskurConfirmTitle;
  titleValues: { name: string } | undefined;
  count: number | null;
  destructive: boolean;
} | null {
  switch (dialog.kind) {
    case IskurDialogKind.Finalize:
      return dialog.name
        ? {
            title: "finalizeTitle",
            titleValues: { name: dialog.name },
            count: dialog.count,
            destructive: false,
          }
        : {
            title: "finalizeAllTitle",
            titleValues: undefined,
            count: dialog.count,
            destructive: false,
          };
    case IskurDialogKind.DeleteUnit:
      return {
        title: "deleteUnitTitle",
        titleValues: { name: dialog.unit.name },
        count: null,
        destructive: true,
      };
    case IskurDialogKind.DeleteTeam:
      return {
        title: "deleteTeamTitle",
        titleValues: { name: dialog.team.name },
        count: null,
        destructive: true,
      };
    default:
      return null;
  }
}

/** The unit/team dialog's title key, or null for any other dialog. */
export function nameDialogTitle(dialog: IskurDialog) {
  if (dialog.kind === IskurDialogKind.Unit) {
    return dialog.unit ? "editUnitTitle" : "addUnitTitle";
  }
  if (dialog.kind === IskurDialogKind.Team) {
    return dialog.team ? "renameTeamTitle" : "addTeamTitle";
  }
  return null;
}
