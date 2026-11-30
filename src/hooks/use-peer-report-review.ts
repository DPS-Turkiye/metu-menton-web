"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { iskurWorkspaceQueryKey } from "@/hooks/use-iskur-workspace";
import {
  PEER_REVISION_NOTE_MAX,
  type PeerReportKind,
  type PeerReviewedReport,
} from "@/interfaces/peer-report-review";
import { ToastTone } from "@/interfaces/toast";
import { getIskurWorkspace } from "@/lib/client/iskur-workspace";
import {
  approvePeerWeeklyReport,
  getPeerReviewedReport,
  getPeerReviewQueue,
  requestPeerWeeklyRevision,
} from "@/lib/client/peer-report-review";
import {
  canDecide,
  groupReviewQueue,
  isWaitingWeek,
  peerReportHref,
  reviewUnits,
} from "@/lib/peer-report-review";
import { useToast } from "@/stores/toast-store";
import { ALL_UNITS, ReviewStatusFilter } from "@/types/peer-report-review";

const peerReviewQueueKey = (programId: string) =>
  ["peer-report-review", programId] as const;

const peerReviewedReportKey = (kind: PeerReportKind, reportId: string) =>
  ["peer-report-review", "report", kind, reportId] as const;

/**
 * The coordinator's peer-mentor reports, grouped by İŞKUR unit as the program places its interns today. The units
 * come from the İŞKUR workspace when the program runs İŞKUR; without it, or if it fails, every report is unit-less.
 */
export function usePeerReportReview(
  programId: string,
  hasIskur: boolean,
  resolveHref: (href: string) => string,
) {
  const queue = useQuery({
    queryKey: peerReviewQueueKey(programId),
    queryFn: () => getPeerReviewQueue(programId),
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
    loading: queue.isPending,
    error: queue.error,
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
    hrefOf: (kind: PeerReportKind, reportId: string) =>
      resolveHref(peerReportHref(programId, kind, reportId)),
  };
}

/** One sent report as the coordinator reads it, with "Onayla" and "Revizyon iste" on a weekly summary in review. */
export function usePeerReviewedReport(
  programId: string,
  kind: PeerReportKind,
  reportId: string,
) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const report = useQuery({
    queryKey: peerReviewedReportKey(kind, reportId),
    queryFn: () => getPeerReviewedReport(kind, reportId),
  });
  const [revising, setRevising] = useState(false);
  const [note, setNote] = useState("");

  const settle = (saved: PeerReviewedReport, message: string) => {
    queryClient.setQueryData(peerReviewedReportKey(kind, reportId), saved);
    // The week's decision changes its daily and meeting reports too, so the whole list is read again.
    void queryClient.invalidateQueries({
      queryKey: peerReviewQueueKey(programId),
    });
    setRevising(false);
    setNote("");
    showToast({ message, tone: ToastTone.Success });
  };
  const failed = () =>
    showToast({ message: t("decisionFailed"), tone: ToastTone.Error });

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
  return {
    report: data,
    loading: report.isPending,
    error: report.error,
    retry: () => void report.refetch(),
    decidable: data ? canDecide(data) : false,
    busy: approve.isPending || revise.isPending,
    approve: () => approve.mutate(),
    revising,
    startRevision: () => setRevising(true),
    cancelRevision: () => {
      setRevising(false);
      setNote("");
    },
    note,
    setNote: (value: string) => setNote(value.slice(0, PEER_REVISION_NOTE_MAX)),
    noteReady: note.trim().length > 0,
    sendRevision: () => {
      if (note.trim()) revise.mutate(note.trim());
    },
  };
}
