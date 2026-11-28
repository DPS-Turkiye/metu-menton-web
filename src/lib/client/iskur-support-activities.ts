import type {
  IskurSupportActivities,
  IskurSupportActivityInput,
} from "@/interfaces/iskur-support-activities";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const base = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/iskur/support-activities`;

export async function getIskurSupportActivities(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurSupportActivities>(base(programId)),
  );
}

export async function createDefaultIskurSupportActivities(programId: string) {
  return requireSuccess(
    await backendHttp.post<IskurSupportActivities>(
      `${base(programId)}/default`,
    ),
  );
}

export async function createIskurSupportActivity(
  programId: string,
  input: IskurSupportActivityInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurSupportActivities>(base(programId), input),
  );
}

export async function updateIskurSupportActivity(
  programId: string,
  activityId: string,
  input: IskurSupportActivityInput,
) {
  return requireSuccess(
    await backendHttp.put<IskurSupportActivities>(
      `${base(programId)}/${encodeURIComponent(activityId)}`,
      input,
    ),
  );
}

export async function deleteIskurSupportActivity(
  programId: string,
  activityId: string,
) {
  return requireSuccess(
    await backendHttp.delete<IskurSupportActivities>(
      `${base(programId)}/${encodeURIComponent(activityId)}`,
    ),
  );
}
