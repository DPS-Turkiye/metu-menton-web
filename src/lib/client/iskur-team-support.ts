import type {
  IskurTeamSupport,
  IskurTeamSupportInput,
  IskurTeamSupports,
} from "@/interfaces/iskur-team-support";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const BASE = "/api/iskur/team-support";

export async function getIskurTeamSupports() {
  return requireSuccess(await backendHttp.get<IskurTeamSupports>(BASE));
}

export async function openIskurTeamSupport(input: IskurTeamSupportInput) {
  return requireSuccess(await backendHttp.post<IskurTeamSupports>(BASE, input));
}

export async function answerIskurTeamSupport(
  requestId: string,
  accept: boolean,
  note: string | null,
) {
  return requireSuccess(
    await backendHttp.post<IskurTeamSupports>(
      `${BASE}/${encodeURIComponent(requestId)}/${accept ? "accept" : "decline"}`,
      { note },
    ),
  );
}

export async function getIskurTaskSupports(taskId: string) {
  return requireSuccess(
    await backendHttp.get<IskurTeamSupport[]>(
      `/api/iskur/tasks/${encodeURIComponent(taskId)}/team-support`,
    ),
  );
}
