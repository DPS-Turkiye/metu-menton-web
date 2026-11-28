"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { AttendanceRange } from "@/interfaces/program-attendance";
import type { SessionsExportFormat } from "@/interfaces/program-report";
import { ToastTone } from "@/interfaces/toast";
import {
  downloadProgramAttendance,
  getProgramAttendance,
} from "@/lib/client/program-attendance";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * The coordinator's weekly attendance report. With both days empty it covers
 * the program from its start to today; a range needs both days, in order.
 */
export function useProgramAttendance(programId: string) {
  const t = useTranslations("programReport.attendance");
  const { showToast } = useToast();
  const [days, setDays] = useState({ from: "", to: "" });
  const filtered = Boolean(days.from || days.to);
  const valid =
    !filtered || (Boolean(days.from && days.to) && days.from <= days.to);
  const range: AttendanceRange =
    filtered && valid ? { from: days.from, to: days.to } : null;
  const query = useQuery({
    queryKey: ["program-attendance", programId, range],
    queryFn: () => getProgramAttendance(programId, range),
    enabled: valid,
  });
  const download = useMutation({
    mutationFn: (format: SessionsExportFormat) =>
      downloadProgramAttendance(programId, { range, format }),
    onError: (error: Error) => {
      showToast({
        message: errorMessage(error, t("exportFailed")),
        tone: ToastTone.Error,
      });
    },
  });
  return {
    ...days,
    valid,
    filtered,
    query,
    setFrom: (from: string) => setDays((current) => ({ ...current, from })),
    setTo: (to: string) => setDays((current) => ({ ...current, to })),
    clear: () => setDays({ from: "", to: "" }),
    /** Whether a file can be asked for now: a valid range, and no file on its way. */
    canExport: valid && !download.isPending,
    exportFile: (format: SessionsExportFormat) => {
      if (valid && !download.isPending) download.mutate(format);
    },
  };
}
