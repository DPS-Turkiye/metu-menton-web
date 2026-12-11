"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type {
  ProgramPeerSessionsFilter,
  SessionsExportFormat,
} from "@/interfaces/program-report";
import { ToastTone } from "@/interfaces/toast";
import {
  downloadProgramPeerSessions,
  getProgramPeerSessions,
} from "@/lib/client/program-report";
import { isoDay } from "@/lib/coordinator-calendar";
import { isValidDayRange } from "@/lib/program-peer-sessions";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

function currentMonthFilter(now = new Date()): ProgramPeerSessionsFilter {
  return {
    from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: isoDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    mentorId: "",
    menteeId: "",
    state: null,
  };
}

/**
 * Görüşmeler: the program's peer sessions one row each, the current month to start with. Any filter change goes
 * back to the first page; the file holds every row the filters match, not just the page.
 */
export function useProgramPeerSessions(programId: string) {
  const t = useTranslations("programReport.peerSessions");
  const { showToast } = useToast();
  const [filter, setFilter] = useState(() => currentMonthFilter());
  const [page, setPage] = useState(0);
  const valid = isValidDayRange(filter);
  const query = useQuery({
    queryKey: ["program-peer-sessions", programId, filter, page],
    queryFn: () => getProgramPeerSessions(programId, filter, page),
    enabled: valid,
    placeholderData: keepPreviousData,
  });
  const download = useMutation({
    mutationFn: (format: SessionsExportFormat) =>
      downloadProgramPeerSessions(programId, filter, format),
    onError: (error: Error) => {
      showToast({
        message: errorMessage(error, t("exportFailed")),
        tone: ToastTone.Error,
      });
    },
  });
  const totalPages = query.data?.sessions.totalPages ?? 0;
  return {
    filter,
    valid,
    query,
    rows: query.data?.sessions.content ?? [],
    total: query.data?.sessions.totalElements ?? 0,
    mentors: query.data?.mentors ?? [],
    mentees: query.data?.mentees ?? [],
    page,
    totalPages,
    hasPrevious: page > 0,
    hasNext: page + 1 < totalPages,
    previous: () => setPage((current) => Math.max(0, current - 1)),
    next: () =>
      setPage((current) => (current + 1 < totalPages ? current + 1 : current)),
    update: (change: Partial<ProgramPeerSessionsFilter>) => {
      setFilter((current) => ({ ...current, ...change }));
      setPage(0);
    },
    /** Whether a file can be asked for now: a valid range, and no file on its way. */
    canExport: valid && !download.isPending,
    exportFile: (format: SessionsExportFormat) => {
      if (valid && !download.isPending) download.mutate(format);
    },
  };
}
