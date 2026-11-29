import type { AdminStudentRow } from "@/interfaces/admin-membership";
import type {
  AchievementProgress,
  BadgeAward,
  GateBadgeRow,
  GateBadgeState,
  PrismDecisionInput,
  PrismDecisionResult,
  PublicBadge,
} from "@/interfaces/badges";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const programBadges = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/badges`;

export async function getMyBadges() {
  return requireSuccess(
    await backendHttp.get<BadgeAward[]>("/api/badges/mine"),
  );
}

export async function getMyAchievements() {
  return requireSuccess(
    await backendHttp.get<AchievementProgress[]>(
      "/api/badges/mine/achievements",
    ),
  );
}

export async function getUserBadges(userId: string) {
  return requireSuccess(
    await backendHttp.get<PublicBadge[]>(
      `/api/users/${encodeURIComponent(userId)}/badges`,
    ),
  );
}

export async function getProgramBadgeRoster(
  programId: string,
  state: GateBadgeState | null,
) {
  return requireSuccess(
    await backendHttp.get<GateBadgeRow[]>(
      `${programBadges(programId)}/roster`,
      state ? { params: { state } } : undefined,
    ),
  );
}

export async function postGateBadgeAward(programId: string, userId: string) {
  return requireSuccess(
    await backendHttp.post<GateBadgeRow>(`${programBadges(programId)}/awards`, {
      userId,
    }),
  );
}

export async function postGateBadgeRevoke(
  programId: string,
  awardId: string,
  reason: string,
) {
  return requireSuccess(
    await backendHttp.post<GateBadgeRow>(
      `${programBadges(programId)}/awards/${encodeURIComponent(awardId)}/revoke`,
      { reason: reason.trim() },
    ),
  );
}

export async function getAdminStudents(state: GateBadgeState | null) {
  return requireSuccess(
    await backendHttp.get<AdminStudentRow[]>(
      "/api/admin/students",
      state ? { params: { state } } : undefined,
    ),
  );
}

export async function postPrismDecisions(
  programId: string,
  input: PrismDecisionInput,
) {
  return requireSuccess(
    await backendHttp.post<PrismDecisionResult[]>(
      `${programBadges(programId)}/prism-decisions`,
      input,
    ),
  );
}
