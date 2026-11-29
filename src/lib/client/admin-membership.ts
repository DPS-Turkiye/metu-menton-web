import type {
  ProgramMembership,
  ProgramMembershipChange,
} from "@/interfaces/admin-membership";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp, withToken } from "@/lib/client/backend-http";

const membershipUrl = (userId: string) =>
  `/api/admin/users/${encodeURIComponent(userId)}/program`;

export async function getProgramMembership(userId: string) {
  return requireSuccess(
    await backendHttp.get<ProgramMembership>(membershipUrl(userId)),
  );
}

/**
 * A change revokes badges and permissions, so it carries the admin's own Firebase token rather than riding on the
 * session cookie, as deleting an account does. A refusal for open work carries it as `ClientApiError.blockers`.
 */
export async function addStudentToProgram(
  userId: string,
  programId: string,
  idToken: string,
) {
  return requireSuccess(
    await backendHttp.put<ProgramMembershipChange>(
      membershipUrl(userId),
      { programId },
      withToken(idToken),
    ),
  );
}

export async function removeStudentFromProgram(
  userId: string,
  idToken: string,
) {
  return requireSuccess(
    await backendHttp.delete<ProgramMembershipChange>(
      membershipUrl(userId),
      withToken(idToken),
    ),
  );
}
