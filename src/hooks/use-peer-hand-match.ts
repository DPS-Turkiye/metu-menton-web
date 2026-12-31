"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { COORDINATOR_PEER_MATCHES_QUERY_KEY } from "@/hooks/use-coordinator-peer-matches";
import type {
  CoordinatorPeerMatch,
  CreatePeerHandMatchInput,
} from "@/interfaces/coordinator-peer-match";
import type { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { ToastTone } from "@/interfaces/toast";
import {
  createPeerHandMatch,
  endPeerMatch,
  getPeerHandMatchCandidates,
  getPeerHandMatchSlots,
} from "@/lib/client/coordinator-peer-matches";
import {
  HAND_MATCH_NOTE_MAX,
  handMatchWarnings,
  mentorsForCategory,
} from "@/lib/coordinator-peer-matches";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import { HandMatchWarning } from "@/types/coordinator-peer-matches";

export const PEER_HAND_MATCH_CANDIDATES_QUERY_KEY = [
  "peer-hand-match-candidates",
] as const;
export const PEER_HAND_MATCH_SLOTS_QUERY_KEY = [
  "peer-hand-match-slots",
] as const;

type HandMatchPick = {
  studentId: string | null;
  mentorId: string | null;
  category: PeerTopicCategory | null;
  slotId: string | null;
  override: boolean;
};

const NOTHING_PICKED: HandMatchPick = {
  studentId: null,
  mentorId: null,
  category: null,
  slotId: null,
  override: false,
};

/** "Yeni eşleşme": the program, the pair, the category and the first session's time, then the match. */
export function usePeerHandMatchForm({
  initialProgramId,
  onDone,
}: {
  initialProgramId: string | null;
  onDone: () => void;
}) {
  const t = useTranslations("coordinatorPeerMatches.handMatch");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [programId, setProgramIdState] = useState(initialProgramId);
  const [pick, setPick] = useState<HandMatchPick>(NOTHING_PICKED);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  // A second click before the first answer re-renders must not send the match twice.
  const submitting = useRef(false);

  const candidates = useQuery({
    queryKey: [...PEER_HAND_MATCH_CANDIDATES_QUERY_KEY, programId],
    queryFn: () => getPeerHandMatchCandidates(programId ?? ""),
    enabled: programId !== null,
  });
  const students = candidates.data?.students ?? [];
  const mentors = candidates.data?.mentors ?? [];
  // A person who dropped out of a refreshed list counts as not picked.
  const student = students.find((one) => one.id === pick.studentId) ?? null;
  const mentor = mentors.find((one) => one.id === pick.mentorId) ?? null;
  const { category } = pick;
  const studentId = student?.id ?? null;
  const mentorId = mentor?.id ?? null;
  const pairPicked =
    programId !== null && mentorId !== null && studentId !== null;
  const slots = useQuery({
    queryKey: [
      ...PEER_HAND_MATCH_SLOTS_QUERY_KEY,
      programId,
      mentorId,
      studentId,
    ],
    queryFn: () =>
      getPeerHandMatchSlots(programId ?? "", mentorId ?? "", studentId ?? ""),
    enabled: pairPicked,
  });
  const create = useMutation({
    mutationFn: (input: CreatePeerHandMatchInput) => createPeerHandMatch(input),
  });

  const warnings = handMatchWarnings(mentor, category);
  const mentorFull = warnings.includes(HandMatchWarning.Full);
  const slotList = pairPicked ? (slots.data ?? []) : [];
  const slot =
    slotList.find((candidate) => candidate.id === pick.slotId) ?? null;
  const noteTooLong = note.trim().length > HAND_MATCH_NOTE_MAX;
  const input: CreatePeerHandMatchInput | null =
    programId !== null &&
    studentId !== null &&
    mentorId !== null &&
    category !== null &&
    slot !== null &&
    !noteTooLong &&
    !mentorFull &&
    (warnings.length === 0 || pick.override)
      ? {
          programId,
          studentId,
          mentorId,
          category,
          slotId: slot.id,
          note: note.trim() || null,
          override: pick.override,
        }
      : null;

  /**
   * Another student, mentor or category asks for the warnings' confirmation again (picking a time does not);
   * another pair needs another time.
   */
  const choose = (next: Partial<HandMatchPick>) => {
    setError(null);
    setPick((current) => {
      const pairChanged =
        (next.studentId !== undefined &&
          next.studentId !== current.studentId) ||
        (next.mentorId !== undefined && next.mentorId !== current.mentorId);
      const asksAgain =
        pairChanged ||
        (next.category !== undefined && next.category !== current.category);
      return {
        ...current,
        ...next,
        slotId: pairChanged ? null : (next.slotId ?? current.slotId),
        override: next.override ?? (asksAgain ? false : current.override),
      };
    });
  };

  const submit = async () => {
    if (!input || submitting.current) return;
    submitting.current = true;
    setError(null);
    try {
      await create.mutateAsync(input);
    } catch (createError) {
      submitting.current = false;
      setError(errorMessage(createError, t("failed")));
      // The time or the mentor's last place may have gone meanwhile; the form then shows what is still free.
      for (const queryKey of [
        PEER_HAND_MATCH_CANDIDATES_QUERY_KEY,
        PEER_HAND_MATCH_SLOTS_QUERY_KEY,
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      return;
    }
    showToast({ message: t("done"), tone: ToastTone.Success });
    onDone();
    for (const queryKey of [
      COORDINATOR_PEER_MATCHES_QUERY_KEY,
      PEER_HAND_MATCH_CANDIDATES_QUERY_KEY,
      PEER_HAND_MATCH_SLOTS_QUERY_KEY,
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  return {
    programId,
    /** Another program's people: everything picked goes. */
    setProgramId: (value: string | null) => {
      setProgramIdState(value);
      setPick(NOTHING_PICKED);
      setError(null);
    },
    candidates,
    categories: candidates.data?.categories ?? [],
    students,
    /** Mentors who list the chosen category first. */
    mentors: mentorsForCategory(mentors, category),
    /** What is picked, with a person who left the refreshed lists cleared. */
    pick: { ...pick, studentId, mentorId },
    chooseStudent: (id: string | null) => choose({ studentId: id }),
    chooseMentor: (id: string | null) => choose({ mentorId: id }),
    chooseCategory: (value: PeerTopicCategory | null) =>
      choose({ category: value }),
    chooseSlot: (id: string) => choose({ slotId: id }),
    setOverride: (override: boolean) => choose({ override }),
    mentor,
    warnings,
    /** No place left: no confirmation gets past it. */
    mentorFull,
    slots: {
      /** The student and the mentor are picked, so their common free times are asked for. */
      pairPicked,
      isLoading: pairPicked && slots.isLoading,
      loadError: pairPicked && slots.isError,
      list: slotList,
      none: pairPicked && slots.isSuccess && slotList.length === 0,
      selected: slot,
    },
    note,
    setNote: (value: string) => {
      setError(null);
      setNote(value);
    },
    noteTooLong,
    canSubmit: input !== null && !create.isPending,
    isSubmitting: create.isPending,
    submit,
    error,
  };
}

export type PeerHandMatchForm = ReturnType<typeof usePeerHandMatchForm>;

/** "Eşleşmeyi sonlandır" in a match's drawer, behind a confirmation with an optional reason. */
export function usePeerMatchEnd(match: CoordinatorPeerMatch) {
  const t = useTranslations("coordinatorPeerMatches.end");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const end = useMutation({
    mutationFn: (text: string) => endPeerMatch(match.requestId, text),
  });
  const reasonTooLong = reason.trim().length > HAND_MATCH_NOTE_MAX;

  const confirm = async () => {
    if (end.isPending || reasonTooLong) return;
    setError(null);
    try {
      await end.mutateAsync(reason);
    } catch (endError) {
      setError(errorMessage(endError, t("failed")));
      return;
    }
    showToast({ message: t("done"), tone: ToastTone.Success });
    setConfirming(false);
    setReason("");
    for (const queryKey of [
      COORDINATOR_PEER_MATCHES_QUERY_KEY,
      PEER_HAND_MATCH_CANDIDATES_QUERY_KEY,
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  return {
    /** Only a match that goes on can be ended. */
    canEnd: !match.ended,
    confirming,
    ask: () => {
      setError(null);
      setConfirming(true);
    },
    /** Vazgeç while the call is on its way would hide its outcome. */
    cancel: () => {
      if (end.isPending) return;
      setConfirming(false);
      setReason("");
      setError(null);
    },
    reason,
    setReason,
    reasonTooLong,
    confirm,
    isEnding: end.isPending,
    error,
  };
}

export type PeerMatchEnd = ReturnType<typeof usePeerMatchEnd>;
