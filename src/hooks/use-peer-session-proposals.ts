"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import {
  MEETING_PROPOSALS_QUERY_KEY,
  useMeetingProposals,
} from "@/hooks/use-meeting-proposals";
import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import { STUDENT_HOME_QUERY_KEY } from "@/hooks/use-student-home";
import type { MeetingProposal } from "@/interfaces/meeting-proposal";
import { ToastTone } from "@/interfaces/toast";
import {
  getPeerProposalSlots,
  suggestPeerSessionTime,
} from "@/lib/client/peer-mentoring";
import { isPeerProposal } from "@/lib/meeting-proposals";
import { useToast } from "@/stores/toast-store";

export const peerProposalSlotsQueryKey = (requestId: string) =>
  ["peer-mentoring", "proposal-slots", requestId] as const;

const BOOKED_BY_AN_ANSWER = [
  STUDENT_APPOINTMENTS_QUERY_KEY,
  STUDENT_HOME_QUERY_KEY,
] as const;

/**
 * Randevularım's "Görüşme saati önerileri": the times proposed for the student's peer matches, as mentor or mentee.
 * Each is accepted, declined with an optional reason, or answered with another of the mentor's free times.
 */
export function usePeerSessionProposals() {
  const proposals = useMeetingProposals({ refreshes: BOOKED_BY_AN_ANSWER });
  const [suggesting, setSuggesting] = useState<MeetingProposal | null>(null);
  return {
    ...proposals,
    proposals: proposals.proposals.filter(isPeerProposal),
    /** The proposal whose "Başka saat öner" dialog is open. */
    suggesting,
    startSuggest: setSuggesting,
    closeSuggest: () => setSuggesting(null),
  };
}

export type PeerSessionProposals = ReturnType<typeof usePeerSessionProposals>;

/** "Başka saat öner": the mentor's times the pair may still meet in, and sending one to the other student. */
export function usePeerSuggestTime(requestId: string, onDone: () => void) {
  const t = useTranslations("peerSessionProposals");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const sending = useRef(false);
  const slots = useQuery({
    queryKey: peerProposalSlotsQueryKey(requestId),
    queryFn: () => getPeerProposalSlots(requestId),
  });
  const suggest = useMutation({
    mutationFn: (slotId: string) => suggestPeerSessionTime(requestId, slotId),
    onSuccess: () => {
      showToast({ message: t("suggested"), tone: ToastTone.Success });
      onDone();
      void queryClient.invalidateQueries({
        queryKey: MEETING_PROPOSALS_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: peerProposalSlotsQueryKey(requestId),
      });
    },
    onSettled: () => {
      sending.current = false;
    },
  });
  return {
    slots: slots.data ?? [],
    isLoading: slots.isLoading,
    loadError: slots.error,
    suggest: (slotId: string) => {
      if (sending.current) return;
      sending.current = true;
      suggest.mutate(slotId);
    },
    isSuggesting: suggest.isPending,
    suggestError: suggest.error,
  };
}
