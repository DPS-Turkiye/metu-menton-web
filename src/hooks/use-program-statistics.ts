"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import type { SessionsExportFormat } from "@/interfaces/program-report";
import { ToastTone } from "@/interfaces/toast";
import {
  downloadProgramStatistics,
  getProgramStatistics,
} from "@/lib/client/program-report";
import {
  filterProgramStatisticsParticipants,
  ParticipantRoleFilter,
} from "@/lib/program-statistics";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/** Enrolled participant statistics, search/role filtering, and XLSX/CSV export for a peer-mentoring program. */
export function useProgramStatistics(programId: string) {
  const t = useTranslations("programReport.statistics");
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<ParticipantRoleFilter>(
    ParticipantRoleFilter.All,
  );

  const query = useQuery({
    queryKey: ["program-statistics", programId],
    queryFn: () => getProgramStatistics(programId),
  });

  const data = query.data;
  const participants = useMemo(
    () =>
      filterProgramStatisticsParticipants(data?.participants ?? [], {
        query: search,
        role,
      }),
    [data, search, role],
  );

  const download = useMutation({
    mutationFn: (format: SessionsExportFormat) =>
      downloadProgramStatistics(programId, format),
    onError: (error: Error) => {
      showToast({
        message: errorMessage(error, t("exportFailed")),
        tone: ToastTone.Error,
      });
    },
  });

  const canExport = Boolean(data) && !download.isPending;

  return {
    query,
    data,
    participants,
    search,
    setSearch,
    role,
    setRole,
    canExport,
    isExporting: download.isPending,
    exportFile: (format: SessionsExportFormat) => {
      if (canExport) download.mutate(format);
    },
  };
}
