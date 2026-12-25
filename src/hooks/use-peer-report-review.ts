"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { iskurWorkspaceQueryKey } from "@/hooks/use-iskur-workspace";
import { useProgramNavigation } from "@/hooks/use-program-navigation";
import {
  PEER_REVISION_NOTE_MAX,
  type PeerReviewedReport,
  type PeerReviewQueueItem,
} from "@/interfaces/peer-report-review";
import { ToastTone } from "@/interfaces/toast";
import { getIskurWorkspace } from "@/lib/client/iskur-workspace";
import {
  approvePeerWeeklyReport,
  getPeerMeetingReport,
  getPeerReviewQueue,
  getPeerWeeklyReport,
  requestPeerWeeklyRevision,
} from "@/lib/client/peer-report-review";
import {
  canDecide,
  groupReviewQueue,
  isAlreadyDecided,
  isReadableWeek,
  isWaitingWeek,
  meetingOfProgram,
  peerWeeklyReportHref,
  REVIEW_LIST_STATUSES,
  reviewUnits,
  weekOfProgram,
} from "@/lib/peer-report-review";
import {
  keptPeerSessionsSearch,
  withPeerSessionsSearch,
} from "@/lib/program-peer-sessions";
import { useToast } from "@/stores/toast-store";
import { ALL_UNITS, ReviewStatusFilter } from "@/types/peer-report-review";

const peerReviewQueueKey = (programId: string) =>
  ["peer-report-review", programId] as const;

const peerWeeklyReportKey = (reportId: string) =>
  ["peer-report-review", "week", reportId] as const;
const peerMeetingReportKey = (reportId: string) =>
  ["peer-report-review", "meeting", reportId] as const;

async function everySentWeek(programId: string) {
  const lists = await Promise.all(
    REVIEW_LIST_STATUSES.map((status) => getPeerReviewQueue(programId, status)),
  );
  return lists.flat();
}

/**
 * The coordinator's weekly summaries in every sent status, grouped by İŞKUR unit as the program places its interns
 * today. The units come from the İŞKUR workspace when the program runs İŞKUR; without it, or if it fails, every
 * report is unit-less.
 */
export function usePeerReportReview(
  programId: string,
  hasIskur: boolean,
  resolveHref: (href: string) => string,
) {
  const queue = useQuery({
    queryKey: peerReviewQueueKey(programId),
    queryFn: () => everySentWeek(programId),
  });
  const workspace = useQuery({
    queryKey: iskurWorkspaceQueryKey(programId),
    queryFn: () => getIskurWorkspace(programId),
    enabled: hasIskur,
  });
  const [status, setStatus] = useState(ReviewStatusFilter.InReview);
  const [unitId, setUnitId] = useState(ALL_UNITS);
  const items = queue.data ?? [];
  const placement = workspace.data ?? null;
  return {
    // Waiting for the units too, so the reports don't flash under "Birimi yok" before their units arrive.
    loading: queue.isPending || (hasIskur && workspace.isPending),
    // A failed refetch keeps the list already shown; only a list never loaded becomes the error.
    error: queue.data ? null : queue.error,
    retry: () => void queue.refetch(),
    groups: groupReviewQueue(items, placement, { status, unitId }),
    units: reviewUnits(placement),
    unitsFailed: hasIskur && workspace.isError,
    waiting: items.filter(isWaitingWeek).length,
    total: items.length,
    status,
    setStatus,
    unitId,
    setUnitId,
    /** The week's page, or null while it is back with its mentor and can't be opened. */
    hrefOf: (item: PeerReviewQueueItem) =>
      isReadableWeek(item)
        ? resolveHref(peerWeeklyReportHref(programId, item.id))
        : null,
  };
}

/** One weekly summary as the coordinator reads it, with "Onayla" and "Revizyon iste" while it is in review. */
export function usePeerWeeklyReport(programId: string, reportId: string) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const report = useQuery({
    queryKey: peerWeeklyReportKey(reportId),
    queryFn: () => getPeerWeeklyReport(reportId),
  });
  const [revising, setRevising] = useState(false);
  const [note, setNote] = useState("");

  const closeRevision = () => {
    setRevising(false);
    setNote("");
  };
  // The week's decision changes its daily and meeting reports too, so the whole list is read again.
  const refreshList = () =>
    void queryClient.invalidateQueries({
      queryKey: peerReviewQueueKey(programId),
    });
  const settle = (saved: PeerReviewedReport, message: string) => {
    queryClient.setQueryData(peerWeeklyReportKey(reportId), saved);
    refreshList();
    closeRevision();
    showToast({ message, tone: ToastTone.Success });
  };
  const failed = (error: unknown) => {
    if (!isAlreadyDecided(error)) {
      showToast({ message: t("decisionFailed"), tone: ToastTone.Error });
      return;
    }
    // Retrying can only fail again, so show the decision that was made instead of the buttons.
    void report.refetch();
    refreshList();
    closeRevision();
    showToast({ message: t("alreadyDecided"), tone: ToastTone.Info });
  };

  const approve = useMutation({
    mutationFn: () => approvePeerWeeklyReport(reportId),
    onSuccess: (saved) => settle(saved, t("approved")),
    onError: failed,
  });
  const revise = useMutation({
    mutationFn: (text: string) => requestPeerWeeklyRevision(reportId, text),
    onSuccess: (saved) => settle(saved, t("revisionSent")),
    onError: failed,
  });

  const data = report.data ?? null;
  const week = weekOfProgram(data, programId);
  return {
    report: data,
    week,
    /** Loaded, but a week of another program (or not a week): this page doesn't show it. */
    elsewhere: data !== null && week === null,
    loading: report.isPending,
    retry: () => void report.refetch(),
    decidable: canDecide(week),
    busy: approve.isPending || revise.isPending,
    approve: () => approve.mutate(),
    revising,
    startRevision: () => setRevising(true),
    cancelRevision: closeRevision,
    note,
    setNote: (value: string) => setNote(value.slice(0, PEER_REVISION_NOTE_MAX)),
    noteReady: note.trim().length > 0,
    sendRevision: () => {
      if (note.trim()) revise.mutate(note.trim());
    },
  };
}

/** One sent meeting report, read-only: the staff only decide on the week it belongs to. */
export function usePeerMeetingReport(programId: string, reportId: string) {
  const navigation = useProgramNavigation(programId);
  const params = useSearchParams();
  const report = useQuery({
    queryKey: peerMeetingReportKey(reportId),
    queryFn: () => getPeerMeetingReport(reportId),
  });
  const data = report.data ?? null;
  const meeting = meetingOfProgram(data, programId);
  return {
    report: data,
    meeting,
    /** Loaded, but another program's: this page doesn't show it. */
    elsewhere: data !== null && meeting === null,
    loading: report.isPending,
    retry: () => void report.refetch(),
    /** Görüşmeler with the filters and page it was left with: they came along in this page's address. */
    backHref: withPeerSessionsSearch(
      `${navigation.baseHref}/report`,
      keptPeerSessionsSearch(params),
    ),
  };
}
