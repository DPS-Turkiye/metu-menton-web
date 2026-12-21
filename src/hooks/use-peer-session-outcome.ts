"use client";

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { PEER_REPORTS_QUERY_KEY } from "@/hooks/peer-report-queries";
import { iskurAssessmentQueryKey } from "@/hooks/use-iskur-assessment-statement";
import { ISKUR_WORKSPACE_KEY } from "@/hooks/use-iskur-workspace";
import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import { STUDENT_HOME_QUERY_KEY } from "@/hooks/use-student-home";
import { ToastTone } from "@/interfaces/toast";
import { isConflictError } from "@/lib/client/api";
import {
  postMeetingFeedback,
  setMeetingHeld,
  setMeetingNoShow,
} from "@/lib/client/meetings";
import { ISKUR_WEEK_KEY } from "@/lib/iskur-weeks";
import {
  peerSessionFeedback,
  type PeerSessionBenefitId,
} from "@/lib/peer-session-outcome";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import {
  PeerSessionMark,
  PeerSessionOutcome,
} from "@/types/peer-session-outcome";

/**
 * Both sides' appointment cards and the home page's sessions show the outcome. The reports and the İŞKUR hours count
 * only sessions that took place, so a no-show or its undo changes them too.
 */
function invalidateAfterOutcome(queryClient: QueryClient) {
  return Promise.all(
    [
      STUDENT_APPOINTMENTS_QUERY_KEY,
      STUDENT_HOME_QUERY_KEY,
      PEER_REPORTS_QUERY_KEY,
      [ISKUR_WEEK_KEY],
      [ISKUR_WORKSPACE_KEY],
      iskurAssessmentQueryKey,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

/** The undo takes back whichever of the two the session carries; the other call would change nothing. */
function sendMark(
  meetingId: string,
  mark: PeerSessionMark,
  current: PeerSessionOutcome,
) {
  switch (mark) {
    case PeerSessionMark.Held:
      return setMeetingHeld(meetingId, true);
    case PeerSessionMark.NoShow:
      return setMeetingNoShow(meetingId, true);
    case PeerSessionMark.Undo:
      if (current === PeerSessionOutcome.NoShow) {
        return setMeetingNoShow(meetingId, false);
      }
      return setMeetingHeld(meetingId, false);
  }
}

/** The mentor's "Görüşme yapıldı", "Gelmedi" and their undo on one past peer session. */
export function usePeerSessionOutcome(
  meetingId: string,
  current: PeerSessionOutcome,
) {
  const t = useTranslations("iaIskur.session.outcome");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const mutation = useMutation({
    mutationFn: (mark: PeerSessionMark) => sendMark(meetingId, mark, current),
    onSuccess: () => invalidateAfterOutcome(queryClient),
    onError: (error) => {
      // A 409: marked the other way meanwhile (another tab), the mentee rated it, or its report was sent (no undo
      // then); the backend says which, and
      // the refetch shows the current state.
      if (isConflictError(error)) {
        showToast({
          message: errorMessage(error, "") || t("changed"),
          tone: ToastTone.Error,
        });
        void invalidateAfterOutcome(queryClient);
        return;
      }
      showToast({
        message: errorMessage(error, t("failed")),
        tone: ToastTone.Error,
      });
    },
  });
  return {
    pending: mutation.isPending,
    mark: (mark: PeerSessionMark) => mutation.mutate(mark),
  };
}

/** The mentee's rating of one past peer session: stars, optional benefits, sent once. */
export function usePeerSessionRating(meetingId: string) {
  const t = useTranslations("iaIskur.session.rating");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [benefits, setBenefits] = useState<ReadonlySet<PeerSessionBenefitId>>(
    () => new Set(),
  );
  const [error, setError] = useState<string | null>(null);
  const reset = () => {
    setOpen(false);
    setStars(0);
    setBenefits(new Set());
    setError(null);
  };
  const mutation = useMutation({
    mutationFn: () =>
      postMeetingFeedback(meetingId, peerSessionFeedback(stars, benefits)),
    onSuccess: async () => {
      reset();
      await invalidateAfterOutcome(queryClient);
    },
    onError: async (failure) => {
      // A 409: it was rated already (another tab); the refetch turns the button into "Değerlendirildi".
      if (isConflictError(failure)) {
        reset();
        showToast({ message: t("alreadyRated"), tone: ToastTone.Error });
        await invalidateAfterOutcome(queryClient);
        return;
      }
      setError(errorMessage(failure, t("failed")));
    },
  });
  return {
    open,
    stars,
    benefits,
    error,
    submitting: mutation.isPending,
    start: () => setOpen(true),
    // While it sends, the form stays: its answer, or its error, belongs to this form and not to the next one.
    close: () => {
      if (!mutation.isPending) reset();
    },
    setStars,
    toggleBenefit: (id: PeerSessionBenefitId) =>
      setBenefits((picked) => {
        const next = new Set(picked);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      }),
    submit: () => {
      if (stars === 0) {
        setError(t("starsRequired"));
        return;
      }
      setError(null);
      mutation.mutate();
    },
  };
}
