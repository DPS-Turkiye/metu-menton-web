import type {
  IskurTask,
  IskurTaskInput,
  IskurTaskOutputs,
  IskurTaskUpdateInput,
  IskurTeamTasks,
} from "@/interfaces/iskur-tasks";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import { UPLOAD_TIMEOUT_MS } from "@/lib/http-client";

const taskUrl = (taskId: string) =>
  `/api/iskur/tasks/${encodeURIComponent(taskId)}`;

export async function getIskurTeamTasks(weekStart: string | null) {
  const query = weekStart ? `?weekStart=${encodeURIComponent(weekStart)}` : "";
  return requireSuccess(
    await backendHttp.get<IskurTeamTasks>(`/api/iskur/team/tasks${query}`),
  );
}

export async function createIskurTask(input: IskurTaskInput) {
  return requireSuccess(
    await backendHttp.post<IskurTeamTasks>("/api/iskur/team/tasks", input),
  );
}

export async function getIskurTask(taskId: string) {
  return requireSuccess(await backendHttp.get<IskurTask>(taskUrl(taskId)));
}

export async function updateIskurTask(
  taskId: string,
  input: IskurTaskUpdateInput,
) {
  return requireSuccess(
    await backendHttp.patch<IskurTask>(taskUrl(taskId), input),
  );
}

export async function editIskurTask(taskId: string, input: IskurTaskInput) {
  return requireSuccess(
    await backendHttp.put<IskurTeamTasks>(taskUrl(taskId), input),
  );
}

export async function deleteIskurTask(taskId: string) {
  return requireSuccess(
    await backendHttp.delete<IskurTeamTasks>(taskUrl(taskId)),
  );
}

/** Through this app's route, which checks the file's size before it reaches the backend. */
export async function uploadIskurTaskOutput(taskId: string, file: File) {
  const data = new FormData();
  data.set("file", file);
  return requireSuccess(
    await backendHttp.post<IskurTask>(`${taskUrl(taskId)}/outputs`, data, {
      timeout: UPLOAD_TIMEOUT_MS,
    }),
  );
}

export async function removeIskurTaskOutput(taskId: string, outputId: string) {
  return requireSuccess(
    await backendHttp.delete<IskurTask>(outputUrl(taskId, outputId)),
  );
}

function outputUrl(taskId: string, outputId: string) {
  return `${taskUrl(taskId)}/outputs/${encodeURIComponent(outputId)}`;
}

/** Saves a handed-in file; the backend decides who may read it and sends it as an attachment. */
export function downloadIskurTaskOutput(
  taskId: string,
  outputId: string,
  fileName: string,
) {
  return downloadBackendFile(outputUrl(taskId, outputId), {}, fileName);
}

const programOutputsUrl = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/iskur/task-outputs`;

export async function getIskurTaskOutputs(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurTaskOutputs>(programOutputsUrl(programId)),
  );
}

/** The coordinator's download of a handed-in file of their program. */
export function downloadIskurProgramTaskOutput(
  programId: string,
  taskId: string,
  outputId: string,
  fileName: string,
) {
  return downloadBackendFile(
    `${programOutputsUrl(programId)}/${encodeURIComponent(taskId)}/${encodeURIComponent(outputId)}`,
    {},
    fileName,
  );
}
