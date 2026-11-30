"use client";

import { useQuery } from "@tanstack/react-query";

import { useFileDownload } from "@/hooks/use-file-download";
import {
  downloadIskurProgramTaskOutput,
  getIskurTaskOutputs,
} from "@/lib/client/iskur-tasks";

export const iskurTaskOutputsQueryKey = (programId: string) =>
  ["iskur-task-outputs", programId] as const;

/** The coordinator's list of the files handed in with the program's İŞKUR tasks, and saving each of them. */
export function useIskurTaskOutputs(programId: string) {
  const download = useFileDownload();
  const query = useQuery({
    queryKey: iskurTaskOutputsQueryKey(programId),
    queryFn: () => getIskurTaskOutputs(programId),
  });
  const tasks = query.data?.tasks ?? [];
  return {
    isLoading: query.isPending,
    loadError: query.isError,
    tasks,
    enabled: query.data?.enabled ?? false,
    fileCount: tasks.reduce((sum, task) => sum + task.files.length, 0),
    /** The file on its way. */
    busyFileId: download.busyKey,
    openFile: (taskId: string, outputId: string, fileName: string) =>
      download.start(outputId, () =>
        downloadIskurProgramTaskOutput(programId, taskId, outputId, fileName),
      ),
  };
}
