"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import type { CoordinatorWarning } from "@/interfaces/coordinator-warning";
import { ToastTone } from "@/interfaces/toast";
import {
  getCoordinatorWarnings,
  handleCoordinatorWarning,
} from "@/lib/client/coordinator-warnings";
import {
  groupWarnings,
  spansPrograms,
  warningKey,
  warningMessageHref,
} from "@/lib/coordinator-warnings";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

export const COORDINATOR_WARNINGS_QUERY_KEY = ["coordinator-warnings"] as const;

const coordinatorWarningsQueryKey = (programId: string | null) =>
  [...COORDINATOR_WARNINGS_QUERY_KEY, programId ?? "all"] as const;

/**
 * The coordinator home's "Yardıma ihtiyacı olanlar": the warnings grouped by kind, the way to write to each person,
 * and marking one as handled. Off where the ODTÜ features do not run (the Teknokent edition has no such endpoint).
 */
export function useCoordinatorWarnings(
  programId: string | null,
  enabled: boolean,
) {
  const t = useTranslations("coordinatorWarnings");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const query = useQuery({
    queryKey: coordinatorWarningsQueryKey(programId),
    queryFn: () => getCoordinatorWarnings(programId),
    enabled,
  });
  const handle = useMutation({
    mutationFn: (warning: CoordinatorWarning) =>
      handleCoordinatorWarning({
        programId: warning.programId,
        kind: warning.kind,
        subjectKey: warning.subjectKey,
      }),
    onSuccess: () =>
      showToast({ message: t("handled"), tone: ToastTone.Success }),
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("handleFailed")),
        tone: ToastTone.Error,
      }),
    // After a refusal too: the warning may already be gone. Kept pending until the refetch lands, so the line cannot
    // be handled twice.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: COORDINATOR_WARNINGS_QUERY_KEY,
      }),
  });
  const warnings = query.data ?? [];
  return {
    groups: groupWarnings(warnings),
    namePrograms: spansPrograms(warnings),
    error: query.error,
    messageHref: warningMessageHref,
    keyOf: warningKey,
    markHandled: (warning: CoordinatorWarning) => handle.mutate(warning),
    handlingKey: handle.isPending ? warningKey(handle.variables) : null,
  };
}
