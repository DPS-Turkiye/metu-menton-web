"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { COORDINATOR_PROGRAM_QUERY_ROOT } from "@/hooks/use-coordinator-program";
import { COORDINATOR_PROGRAMS_QUERY_KEY } from "@/hooks/use-coordinator-programs";
import { useStudentKinds } from "@/hooks/use-student-kinds";
import type { GateBadgeRow } from "@/interfaces/badges";
import {
  ProgramLifecycle,
  type CoordinatorProgram,
} from "@/interfaces/coordinator-program";
import { ProgramFeature, StudentProgramKind } from "@/interfaces/program";
import { ToastTone } from "@/interfaces/toast";
import { ClientApiError } from "@/lib/client/api";
import { correctStudentKind } from "@/lib/client/student-programs";
import { programFeaturesOf } from "@/lib/program-features";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * Corrects a student's "Are you an İŞKUR student?" answer: a move to the running program of the other kind. Offered
 * only while both run.
 */
export function useKindCorrection(program: CoordinatorProgram) {
  const t = useTranslations("kindCorrection");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const kinds = useStudentKinds();
  const [target, setTarget] = useState<GateBadgeRow | null>(null);
  const save = useMutation({
    mutationFn: (row: GateBadgeRow) =>
      correctStudentKind(program.id, row.userId),
    onSuccess: (_moved, row) => {
      showToast({
        message: t("moved", { name: row.fullName }),
        tone: ToastTone.Success,
      });
      setTarget(null);
      // Both programs changed: their rosters are under the list's key, their details under their own.
      void queryClient.invalidateQueries({
        queryKey: COORDINATOR_PROGRAMS_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: COORDINATOR_PROGRAM_QUERY_ROOT,
      });
    },
  });
  const blockers =
    save.error instanceof ClientApiError ? save.error.blockers : [];
  const bothRun =
    program.lifecycle === ProgramLifecycle.Active &&
    kinds.runs(StudentProgramKind.Iskur) &&
    kinds.runs(StudentProgramKind.PeerMentoring);
  const otherKind = programFeaturesOf(program).includes(ProgramFeature.Iskur)
    ? StudentProgramKind.PeerMentoring
    : StudentProgramKind.Iskur;
  return {
    /** The kind of program a student would move to, or null while only one kind runs. */
    to: bothRun ? otherKind : null,
    target,
    open: (row: GateBadgeRow) => {
      save.reset();
      setTarget(row);
    },
    close: () => {
      if (!save.isPending) setTarget(null);
    },
    blockers,
    error:
      save.error && blockers.length === 0
        ? errorMessage(save.error, t("failed"))
        : null,
    saving: save.isPending,
    confirm: () => {
      if (target && !save.isPending) save.mutate(target);
    },
  };
}
