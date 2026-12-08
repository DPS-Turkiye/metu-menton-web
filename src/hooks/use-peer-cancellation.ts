"use client";

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { PEER_REPORTS_QUERY_KEY } from "@/hooks/peer-report-queries";
import { RECEIVED_PEER_REQUESTS_QUERY_KEY } from "@/hooks/use-peer-mentor-give";
import {
  PEER_MENTOR_QUERY_KEY,
  PEER_MENTOR_SLOTS_QUERY_KEY,
  PEER_MENTORING_REQUESTS_QUERY_KEY,
  PEER_MENTORS_QUERY_KEY,
} from "@/hooks/use-peer-mentoring";
import { PEER_SESSION_SLOTS_QUERY_KEY } from "@/hooks/use-peer-session-booking";
import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import { STUDENT_HOME_QUERY_KEY } from "@/hooks/use-student-home";
import type { Appointment } from "@/interfaces/appointment";
import type {
  PeerMentoringRequest,
  PeerSessionCancelCategory,
} from "@/interfaces/peer-mentoring";
import { ToastTone } from "@/interfaces/toast";
import {
  cancelPeerMentoring,
  cancelPeerSession,
} from "@/lib/client/peer-mentoring";
import {
  canCancelPeerSession,
  isLatePeerCancel,
  PEER_CANCEL_REASON_MAX,
  PEER_SESSION_CANCEL_CATEGORIES,
  type SelectablePeerSessionCancelCategory,
} from "@/lib/peer-mentoring";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * Both sides' requests and appointments, the home page's next session, the mentor's free places and slots (also the
 * times "Görüşme planla" offers for a new session), and the meetings their report cards count all change when a
 * mentoring ends or a session is called off.
 */
function invalidateAfterCancel(queryClient: QueryClient) {
  return Promise.all(
    [
      PEER_MENTORING_REQUESTS_QUERY_KEY,
      RECEIVED_PEER_REQUESTS_QUERY_KEY,
      STUDENT_APPOINTMENTS_QUERY_KEY,
      STUDENT_HOME_QUERY_KEY,
      PEER_MENTOR_QUERY_KEY,
      PEER_MENTORS_QUERY_KEY,
      PEER_MENTOR_SLOTS_QUERY_KEY,
      PEER_SESSION_SLOTS_QUERY_KEY,
      PEER_REPORTS_QUERY_KEY,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

/** What a cancel sends: the trimmed text (null when blank) and, for a session, the category picked. */
type CancelInput = {
  reason: string | null;
  category: PeerSessionCancelCategory | null;
};

/**
 * The confirmation behind either cancel: what it is for, an optional text, a reason category when the cancel needs
 * one, and the outcome.
 */
function usePeerCancelForm<T>(
  namespace: "iaIskur.cancel.mentoring" | "iaIskur.cancel.session",
  cancel: (target: T, input: CancelInput) => Promise<unknown>,
  options: {
    /** Also toast a refusal: a card whose refetch drops it takes its dialog, and the inline error, with it. */
    toastErrors?: boolean;
    /** A session cancel is refused without a reason category. */
    requireCategory?: boolean;
  } = {},
) {
  const t = useTranslations(namespace);
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<T | null>(null);
  const [reason, setReason] = useState("");
  const [category, setCategory] = useState<PeerSessionCancelCategory | null>(
    null,
  );
  const [categoryMissing, setCategoryMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: (input: { target: T } & CancelInput) =>
      cancel(input.target, input),
    // Settled, not only on success: a refused cancel (the other student ended it first, or the session started)
    // still brings every list up to date.
    onSettled: () => invalidateAfterCancel(queryClient),
  });

  const reset = () => {
    setReason("");
    setCategory(null);
    setCategoryMissing(false);
    setError(null);
  };

  const close = () => {
    setTarget(null);
    reset();
  };

  const confirm = async () => {
    if (target === null || mutation.isPending) return;
    if (options.requireCategory && category === null) {
      setCategoryMissing(true);
      return;
    }
    setError(null);
    try {
      await mutation.mutateAsync({
        target,
        reason: reason.trim() || null,
        category,
      });
      showToast({ message: t("done"), tone: ToastTone.Success });
      close();
    } catch (cancelError) {
      const message = errorMessage(cancelError, t("failed"));
      setError(message);
      if (options.toastErrors) showToast({ message, tone: ToastTone.Error });
    }
  };

  return {
    /** What the open confirmation is for; null while it is closed. */
    target,
    ask: (next: T) => {
      reset();
      setTarget(next);
    },
    /** Escape or Vazgeç while the cancel is on its way would hide its outcome. */
    dismiss: () => {
      if (!mutation.isPending) close();
    },
    reason,
    setReason,
    reasonMax: PEER_CANCEL_REASON_MAX,
    category,
    /** Confirm was pressed with no reason category picked. */
    categoryMissing,
    selectCategory: (next: SelectablePeerSessionCancelCategory) => {
      setCategory(next);
      setCategoryMissing(false);
    },
    confirm,
    error,
    isCancelling: mutation.isPending,
  };
}

export type PeerCancelForm = Omit<
  ReturnType<typeof usePeerCancelForm<unknown>>,
  "target" | "ask"
>;

/** "Mentorluğu sonlandır" on an active peer mentoring, from the mentee's or the mentor's list. */
export function usePeerMentoringEnd() {
  return usePeerCancelForm<PeerMentoringRequest>(
    "iaIskur.cancel.mentoring",
    (request, { reason }) => cancelPeerMentoring(request.id, reason),
  );
}

/**
 * "Randevuyu iptal et" on one booked peer session, for either student; the mentoring goes on. A reason category is
 * required, the note goes only to the program's staff, and a cancel under 24 hours before the start is said to be
 * late before it is confirmed.
 */
export function usePeerSessionCancel() {
  const t = useTranslations("iaIskur.cancel.session");
  const { showToast } = useToast();
  const form = usePeerCancelForm<Appointment>(
    "iaIskur.cancel.session",
    (appointment, { reason, category }) => {
      // confirm() refuses an empty category before it gets here.
      if (category === null) throw new Error(t("categoryRequired"));
      return cancelPeerSession(appointment.id, { category, note: reason });
    },
    { toastErrors: true, requireCategory: true },
  );
  // The session the late warning was shown for, so it never outlives its dialog.
  const [lateFor, setLateFor] = useState<string | null>(null);
  const late = form.target !== null && form.target.id === lateFor;
  return {
    ...form,
    categories: PEER_SESSION_CANCEL_CATEGORIES,
    /** Whether the cancel will be recorded as late; the backend decides for good. */
    late,
    /**
     * A dialog left open can cross the 24-hour line: then the warning appears first, and a second press confirms, so
     * nobody makes a late cancel without being told.
     */
    confirm: async () => {
      const target = form.target;
      if (
        target !== null &&
        !late &&
        isLatePeerCancel(target.startsAt, new Date())
      ) {
        setLateFor(target.id);
        return;
      }
      await form.confirm();
    },
    ask: (appointment: Appointment) => {
      // The card was drawn a while ago; a session that has started since is no longer the student's to call off.
      if (!canCancelPeerSession(appointment, new Date())) {
        showToast({ message: t("started"), tone: ToastTone.Error });
        return;
      }
      setLateFor(
        isLatePeerCancel(appointment.startsAt, new Date())
          ? appointment.id
          : null,
      );
      form.ask(appointment);
    },
  };
}
