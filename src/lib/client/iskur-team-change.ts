import type {
  IskurTeamChangeMine,
  IskurTeamChanges,
} from "@/interfaces/iskur-team-change";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const coordinatorBase = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/iskur/team-changes`;

export async function getMyIskurTeamChange() {
  return requireSuccess(
    await backendHttp.get<IskurTeamChangeMine>("/api/iskur/team-change"),
  );
}

export async function askIskurTeamChange(reason: string) {
  return requireSuccess(
    await backendHttp.post<IskurTeamChangeMine>("/api/iskur/team-change", {
      reason,
    }),
  );
}

export async function getIskurTeamChanges(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurTeamChanges>(coordinatorBase(programId)),
  );
}

export async function declineIskurTeamChange(
  programId: string,
  requestId: string,
  note: string,
) {
  return requireSuccess(
    await backendHttp.post<IskurTeamChanges>(
      `${coordinatorBase(programId)}/${encodeURIComponent(requestId)}/decline`,
      { note },
    ),
  );
}
