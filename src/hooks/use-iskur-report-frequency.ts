"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { IskurReportFrequency } from "@/interfaces/iskur-weeks";
import { ToastTone } from "@/interfaces/toast";
import {
  getIskurReportFrequency,
  setIskurReportFrequency,
} from "@/lib/client/iskur-weeks";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

export const iskurReportFrequencyQueryKey = (programId: string) =>
  ["iskur-report-frequency", programId] as const;

/**
 * How a program's team members send their work log. A choice starts next Monday, so what is saved is the change that
 * waits, if any; saving the current option again drops it.
 */
export function useIskurReportFrequency(programId: string) {
  const t = useTranslations("iskurReportFrequency");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<IskurReportFrequency | null>(null);
  const query = useQuery({
    queryKey: iskurReportFrequencyQueryKey(programId),
    queryFn: () => getIskurReportFrequency(programId),
  });
  const change = useMutation({
    mutationFn: (frequency: IskurReportFrequency) =>
      setIskurReportFrequency(programId, frequency),
    onSuccess: (data) => {
      queryClient.setQueryData(iskurReportFrequencyQueryKey(programId), data);
      setPicked(null);
      showToast({ message: t("saved"), tone: ToastTone.Success });
    },
    onError: (failure: Error) =>
      showToast({
        message: errorMessage(failure, t("saveFailed")),
        tone: ToastTone.Error,
      }),
  });
  const setting = query.data ?? null;
  const saved = setting?.upcoming?.frequency ?? setting?.current ?? null;
  const selected = picked ?? saved;
  const canSave = selected != null && selected !== saved && !change.isPending;
  return {
    setting,
    failed: query.isError,
    selected,
    pick: setPicked,
    busy: change.isPending,
    canSave,
    save: () => {
      if (canSave) change.mutate(selected);
    },
  };
}
