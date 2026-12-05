"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import type { Appointment } from "@/interfaces/appointment";
import { updateMeeting } from "@/lib/client/meetings";
import {
  getSessionRecording,
  setSessionRecordingConsent,
} from "@/lib/client/student-appointments";
import { isGoogleMeetLink } from "@/lib/session-recording";
import { errorMessage } from "@/lib/utils";

const SESSION_RECORDING_QUERY_KEY = ["session-recording"] as const;

/** The viewer's consent to record a peer session; the appointments reload with the new state. */
export function useSessionRecordingConsent(meetingId: string) {
  const t = useTranslations("iaStudent.appointments.recording");
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const consent = useMutation({
    mutationFn: (agree: boolean) =>
      setSessionRecordingConsent(meetingId, agree),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: STUDENT_APPOINTMENTS_QUERY_KEY,
      }),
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

/** The peer mentor's Google Meet link for an online session, typed and saved on the meeting. */
export function useSessionMeetLink(appointment: Appointment) {
  const t = useTranslations("iaStudent.appointments.meetLink");
  const queryClient = useQueryClient();
  const [link, setLink] = useState(appointment.onlineUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (meetLink: string) =>
      updateMeeting(appointment.id, { meetLink }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: STUDENT_APPOINTMENTS_QUERY_KEY,
      }),
  });
  const trimmed = link.trim();
  return {
    link,
    setLink: (value: string) => {
      setLink(value);
      setError(null);
    },
    /** Unchanged from the saved link, so there is nothing to save. */
    unchanged: trimmed === (appointment.onlineUrl ?? ""),
    save: () => {
      if (save.isPending) return;
      if (trimmed && !isGoogleMeetLink(trimmed)) {
        setError(t("invalid"));
        return;
      }
      setError(null);
      save.mutate(trimmed, {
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
