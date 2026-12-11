import type {
  IskurGroupTaskDoneInput,
  IskurGroupTaskInput,
  IskurGroupTasks,
  IskurTeamGroupTasks,
} from "@/interfaces/iskur-group-tasks";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const programUrl = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/iskur/group-tasks`;

const taskUrl = (programId: string, taskId: string) =>
  `${programUrl(programId)}/${encodeURIComponent(taskId)}`;

export async function getIskurGroupTasks(programId: string, weekStart: string) {
  return requireSuccess(
    await backendHttp.get<IskurGroupTasks>(
      `${programUrl(programId)}?weekStart=${encodeURIComponent(weekStart)}`,
    ),
  );
}

export async function createIskurGroupTask(
  programId: string,
  input: IskurGroupTaskInput,
) {
  return requireSuccess(
    await backendHttp.post<IskurGroupTasks>(programUrl(programId), input),
  );
}

export async function editIskurGroupTask(
  programId: string,
  taskId: string,
  input: IskurGroupTaskInput,
) {
  return requireSuccess(
    await backendHttp.put<IskurGroupTasks>(taskUrl(programId, taskId), input),
  );
}

export async function deleteIskurGroupTask(programId: string, taskId: string) {
  return requireSuccess(
    await backendHttp.delete<IskurGroupTasks>(taskUrl(programId, taskId)),
  );
}

/** "Geçen haftanın görevlerini kopyala" into {@code weekStart}; a second click adds nothing. */
export async function copyIskurGroupTasks(
  programId: string,
  weekStart: string,
) {
  return requireSuccess(
    await backendHttp.post<IskurGroupTasks>(
      `${programUrl(programId)}/copy-previous-week`,
      { weekStart },
    ),
  );
}

const doneUrl = (taskId: string) =>
  `/api/iskur/group-tasks/${encodeURIComponent(taskId)}/done`;

/** Ekibim's "Koordinatörün bu haftaki görevleri" for the caller's team. */
export async function getIskurTeamGroupTasks(weekStart: string) {
  return requireSuccess(
    await backendHttp.get<IskurTeamGroupTasks>(
      `/api/iskur/team/group-tasks?weekStart=${encodeURIComponent(weekStart)}`,
    ),
  );
}

/** A leader's "Tamamlandı" for their own team. */
export async function markIskurGroupTaskDone(
  taskId: string,
  input: IskurGroupTaskDoneInput,
) {
  return requireSuccess(
    await backendHttp.put<IskurTeamGroupTasks>(doneUrl(taskId), input),
  );
}

/** "Geri al": the team's task is open again. */
export async function reopenIskurGroupTask(taskId: string) {
  return requireSuccess(
    await backendHttp.delete<IskurTeamGroupTasks>(doneUrl(taskId)),
  );
}
