"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import {
  MEETING_PROPOSALS_QUERY_KEY,
  useMeetingProposals,
} from "@/hooks/use-meeting-proposals";
import { PEER_SESSION_SLOTS_QUERY_KEY } from "@/hooks/use-peer-session-booking";
import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import { STUDENT_HOME_QUERY_KEY } from "@/hooks/use-student-home";
import { ToastTone } from "@/interfaces/toast";
import {
  getPeerProposalSlots,
  suggestPeerSessionTime,
} from "@/lib/client/peer-mentoring";
import { isPeerProposal } from "@/lib/meeting-proposals";
import { useToast } from "@/stores/toast-store";

/** Under the booking slots' key, so anything that frees or takes a mentor's time refreshes both. */
export const peerProposalSlotsQueryKey = (requestId: string) =>
  [...PEER_SESSION_SLOTS_QUERY_KEY, "proposal", requestId] as const;

/** A confirmed peer time books the session and takes the mentor's slot. */
const BOOKED_BY_AN_ANSWER = [
  STUDENT_APPOINTMENTS_QUERY_KEY,
  STUDENT_HOME_QUERY_KEY,
  PEER_SESSION_SLOTS_QUERY_KEY,
] as const;

/**
 * Randevularım's "Görüşme saati önerileri": the times proposed for the student's peer matches, as mentor or mentee.
 * Each is accepted, declined with an optional reason, or answered with another of the mentor's free times.
 */
export function usePeerSessionProposals() {
  const proposals = useMeetingProposals({ refreshes: BOOKED_BY_AN_ANSWER });
  const [suggestingId, setSuggestingId] = useState<string | null>(null);
  const peer = proposals.proposals.filter(isPeerProposal);
  return {
    ...proposals,
    proposals: peer,
    /** The proposal whose "Başka saat öner" dialog is open; gone once it is answered or replaced elsewhere. */
    suggesting: peer.find((proposal) => proposal.id === suggestingId) ?? null,
    startSuggest: (proposalId: string) => setSuggestingId(proposalId),
    closeSuggest: () => setSuggestingId(null),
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
    },
    // A refused time (taken meanwhile) leaves the list, and a proposal settled elsewhere closes the dialog.
    onSettled: () => {
      sending.current = false;
      void queryClient.invalidateQueries({
        queryKey: MEETING_PROPOSALS_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: peerProposalSlotsQueryKey(requestId),
      });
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
