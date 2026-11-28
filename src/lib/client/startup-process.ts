import type { StartupProcess } from "@/interfaces/startup-process";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { getProgramTeamDetail } from "@/lib/client/coordinator-programs";
import { ownOrganizationPath } from "@/lib/client/own-organization";

export async function getStartupProcess() {
  return requireSuccess(
    await backendHttp.get<StartupProcess>(
      await ownOrganizationPath("/process"),
    ),
  );
}

/** Hands an Ödev in with the file uploaded through /api/documents first. */
export async function submitAssignment(
  assignmentId: string,
  documentId: string,
) {
  return requireSuccess(
    await backendHttp.put<StartupProcess>(
      await ownOrganizationPath(
        `/process/assignments/${encodeURIComponent(assignmentId)}/submission`,
      ),
      { documentId },
    ),
  );
}

/**
 * A coordinator's view of one program team's process, for the Takımlar drawer. The drawer is for this program's
 * teams, so the team is looked up in the program first and one outside it answers that lookup's refusal. Who may
 * read a process at all is the backend's decision on the process endpoint.
 */
export async function getTeamProcess(
  programId: string,
  organizationId: string,
) {
  await getProgramTeamDetail(programId, organizationId);
  return requireSuccess(
    await backendHttp.get<StartupProcess>(
      `/api/organizations/${encodeURIComponent(organizationId)}/process`,
    ),
  );
}
