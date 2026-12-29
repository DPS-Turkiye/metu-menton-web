"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useCoordinatorPrograms } from "@/hooks/use-coordinator-programs";
import { useProgramNavigation } from "@/hooks/use-program-navigation";
import type {
  ProgramPeerSessionsFilter,
  SessionsExportFormat,
} from "@/interfaces/program-report";
import { ToastTone } from "@/interfaces/toast";
import {
  downloadProgramPeerSessions,
  getProgramPeerSessions,
} from "@/lib/client/program-report";
import {
  coversSemester,
  currentMonthPeerFilter,
  dayRangeProblem,
  keptPeerSessionsSearch,
  peerSessionsFromSearch,
  peerSessionsSearch,
  peerSessionsSemesters,
  withoutMissingPeople,
  withPeerSessionsSearch,
} from "@/lib/program-peer-sessions";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * Görüşmeler: the program's peer sessions one row each, the current month to start with. Any filter change goes
 * back to the first page; the file holds every row the filters match, not just the page.
 */
export function useProgramPeerSessions(programId: string) {
  const t = useTranslations("programReport.peerSessions");
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // The address holds the filters and page, so the way back from a report (or a reload) opens the same rows.
  const [initial] = useState(() =>
    peerSessionsFromSearch(params, currentMonthPeerFilter()),
  );
  const [filter, setFilter] = useState(initial.filter);
  const [page, setPage] = useState(initial.page);
  const search = peerSessionsSearch(filter, page);
  useEffect(() => {
    if (search !== keptPeerSessionsSearch(params)) {
      router.replace(`${pathname}?${search}`, { scroll: false });
    }
  }, [search, params, pathname, router]);
  const rangeProblem = dayRangeProblem(filter);
  const valid = rangeProblem === null;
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
  // New days can drop the picked person from the choices; drop them from the filter too, during render as React
  // suggests for state that follows a fetch, so "Herkes" on screen is what the rows and the file use.
  if (query.data && !query.isPlaceholderData) {
    const kept = withoutMissingPeople(
      filter,
      query.data.mentors,
      query.data.mentees,
    );
    if (kept !== filter) setFilter(kept);
  }
  const { listHref } = useProgramNavigation(programId);
  const semesters = peerSessionsSemesters(useCoordinatorPrograms().data ?? []);
  const update = (change: Partial<ProgramPeerSessionsFilter>) => {
    setFilter((current) => ({ ...current, ...change }));
    setPage(0);
  };
  const totalPages = query.data?.sessions.totalPages ?? 0;
  return {
    filter,
    /** The filters and page as the address keeps them, for a page opened from a row to come back to. */
    search,
    valid,
    rangeProblem,
    query,
    /** The rows on screen are the previous filter's while the new one loads. */
    updating: query.isPlaceholderData,
    rows: query.data?.sessions.content ?? [],
    total: query.data?.sessions.totalElements ?? 0,
    mentors: query.data?.mentors ?? [],
    mentees: query.data?.mentees ?? [],
    /** The page as people count it, from 1, as the shared pagination takes it. */
    pageNumber: page + 1,
    totalPages,
    goToPage: (pageNumber: number) =>
      setPage(Math.min(Math.max(pageNumber, 1), Math.max(totalPages, 1)) - 1),
    update,
    semesters,
    /** The semester shown whole; empty while the days are any others. */
    semesterId:
      semesters.find(
        (semester) =>
          semester.id === programId && coversSemester(filter, semester),
      )?.id ?? "",
    /** Shows a whole semester. Another one is another program, so its own report opens, for everyone in it. */
    chooseSemester: (id: string) => {
      const semester = semesters.find((item) => item.id === id);
      if (!semester) return;
      const { from, to } = semester;
      if (id === programId) {
        update({ from, to });
        return;
      }
      const whole = { ...currentMonthPeerFilter(), from, to };
      router.push(
        withPeerSessionsSearch(
          `${listHref}/${encodeURIComponent(id)}/report`,
          peerSessionsSearch(whole, 0),
        ),
      );
    },
    /** Whether a file can be asked for now: a valid range, and no file on its way. */
    canExport: valid && !download.isPending,
    exportFile: (format: SessionsExportFormat) => {
      if (valid && !download.isPending) download.mutate(format);
    },
  };
}
