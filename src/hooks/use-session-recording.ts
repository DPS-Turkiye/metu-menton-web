"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import { STUDENT_HOME_QUERY_KEY } from "@/hooks/use-student-home";
import type { Appointment } from "@/interfaces/appointment";
import { updateMeeting } from "@/lib/client/meetings";
import {
  deleteSessionRecording,
  getSessionRecording,
  setSessionRecordingConsent,
  stopSessionRecording,
} from "@/lib/client/student-appointments";
import { isGoogleMeetLink } from "@/lib/session-recording";
import { errorMessage } from "@/lib/utils";

const SESSION_RECORDING_QUERY_KEY = ["session-recording"] as const;

/** Randevularım and the home's next-session card read the same appointments, so both reload. */
function reloadAppointments(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: STUDENT_APPOINTMENTS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: STUDENT_HOME_QUERY_KEY }),
  ]);
}

/** The viewer's consent to record a peer session; the appointments reload with the new state. */
export function useSessionRecordingConsent(meetingId: string) {
  const t = useTranslations("iaStudent.appointments.recording");
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const consent = useMutation({
    mutationFn: (agree: boolean) =>
      setSessionRecordingConsent(meetingId, agree),
    onSuccess: () => reloadAppointments(queryClient),
  });
  return {
    setConsent: (agree: boolean) => {
      if (consent.isPending) return;
      setError(null);
      consent.mutate(agree, {
        onError: (failure) => setError(errorMessage(failure, t("failed"))),
      });
    },
    isSaving: consent.isPending,
    error,
  };
}

/** Stopping the bot during the session and deleting the recording; deleting asks once more first. */
export function useSessionRecordingActions(meetingId: string) {
  const t = useTranslations("iaStudent.appointments.recording");
  const queryClient = useQueryClient();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refresh = () =>
    Promise.all([
      reloadAppointments(queryClient),
      queryClient.invalidateQueries({
        queryKey: [...SESSION_RECORDING_QUERY_KEY, meetingId],
      }),
    ]);
  const stop = useMutation({
    mutationFn: () => stopSessionRecording(meetingId),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => deleteSessionRecording(meetingId),
    onSuccess: refresh,
  });
  const busy = stop.isPending || remove.isPending;
  return {
    stop: () => {
      if (busy) return;
      setError(null);
      stop.mutate(undefined, {
        onError: (failure) => setError(errorMessage(failure, t("stopFailed"))),
      });
    },
    askToDelete: () => {
      setError(null);
      setConfirmingDelete(true);
    },
    cancelDelete: () => setConfirmingDelete(false),
    confirmDelete: () => {
      if (busy) return;
      setError(null);
      remove.mutate(undefined, {
        onSuccess: () => setConfirmingDelete(false),
        onError: (failure) =>
          setError(errorMessage(failure, t("deleteFailed"))),
      });
    },
    confirmingDelete,
    busy,
    error,
  };
}

/**
 * The peer mentor's Google Meet link for an online session, typed and saved on the meeting. Until something is typed
 * the field shows the saved link, so one that arrives on a poll (or comes back in Meet's own form) appears; once
 * something is typed it stays, and a link landing meanwhile does not wipe it.
 *
 * The draft remembers the saved link it was typed over. Emptied after another link landed, it gives way to that
 * link, so Save never sends "" over a link the mentor has not seen; emptied over the link it started from, it stays
 * empty, which is how a shown link is removed.
 */
export function useSessionMeetLink(appointment: Appointment) {
  const t = useTranslations("iaStudent.appointments.meetLink");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{ value: string; base: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const saved = appointment.onlineUrl ?? "";
  const live =
    draft !== null && (draft.base === saved || draft.value.trim() !== "")
      ? draft
      : null;
  const link = live?.value ?? saved;
  const save = useMutation({
    mutationFn: (meetLink: string) =>
      updateMeeting(appointment.id, { meetLink }),
    onSuccess: () => reloadAppointments(queryClient),
  });
  const trimmed = link.trim();
  return {
    link,
    setLink: (value: string) => {
      // Typed back to the saved link (or emptied when there is none), the field follows the saved one again.
      setDraft(value === saved ? null : { value, base: live?.base ?? saved });
      setError(null);
    },
    /** Unchanged from the saved link, so there is nothing to save. */
    unchanged: trimmed === saved,
    save: () => {
      if (save.isPending) return;
      if (trimmed && !isGoogleMeetLink(trimmed)) {
        setError(t("invalid"));
        return;
      }
      setError(null);
      save.mutate(trimmed, {
        // Runs once the appointments have reloaded, so the field moves straight to the saved link; anything typed
        // since the click stays.
        onSuccess: () =>
          setDraft((current) =>
            current?.value.trim() === trimmed ? null : current,
          ),
        onError: (failure) => setError(errorMessage(failure, t("failed"))),
      });
    },
    isSaving: save.isPending,
    error,
  };
}

/** A recorded peer session's transcript and AI meeting report. */
export function useSessionRecording(meetingId: string) {
  return useQuery({
    queryKey: [...SESSION_RECORDING_QUERY_KEY, meetingId],
    queryFn: () => getSessionRecording(meetingId),
    // A 404 (not the viewer's session) or a deleted recording won't appear on a retry.
    retry: false,
  });
}
