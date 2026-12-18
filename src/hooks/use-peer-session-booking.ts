"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import {
  STUDENT_APPOINTMENTS_QUERY_KEY,
  useStudentAppointmentsQuery,
} from "@/hooks/use-student-appointments";
import { STUDENT_HOME_QUERY_KEY } from "@/hooks/use-student-home";
import { ToastTone } from "@/interfaces/toast";
import {
  getMentorAvailability,
  scheduleMeeting,
} from "@/lib/client/mentor-requests";
import { nextSessionsByRequest } from "@/lib/peer-mentoring";
import { useToast } from "@/stores/toast-store";

/** Every request's "Görüşme planla" slots; a cancelled session frees its time in them. */
export const PEER_SESSION_SLOTS_QUERY_KEY = [
  "peer-mentoring",
  "slots",
] as const;

export const peerSessionSlotsQueryKey = (requestId: string) =>
  [...PEER_SESSION_SLOTS_QUERY_KEY, requestId] as const;

/** Each of the student's peer requests' next meeting (still to come), by request id. */
export function usePeerRequestSessions({ enabled = true } = {}) {
  const query = useStudentAppointmentsQuery({ enabled });
  const byRequest = useMemo(
    () => nextSessionsByRequest(query.data ?? [], new Date()),
    [query.data],
  );
  // Pending, not loading: the query waits for the office-hours flag before it starts, and counts as loading then too.
  return { byRequest, isLoading: query.isPending };
}

/**
 * "Randevu al" on an accepted peer request: the mentor's free slots and booking one. The backend
 * books for the session's student only, one session ahead at a time: the next once the current one has passed or
 * been cancelled.
 */
export function usePeerSessionBooking(requestId: string, onBooked: () => void) {
  const t = useTranslations(
    "odtuWorkspaces.student.peerMentoring.requests.booking",
  );
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const slots = useQuery({
    queryKey: peerSessionSlotsQueryKey(requestId),
    queryFn: () => getMentorAvailability(requestId),
  });
  const book = useMutation({
    mutationFn: (slotId: string) => scheduleMeeting({ id: requestId, slotId }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: STUDENT_APPOINTMENTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({ queryKey: STUDENT_HOME_QUERY_KEY }),
        queryClient.invalidateQueries({
          queryKey: peerSessionSlotsQueryKey(requestId),
        }),
      ]);
      showToast({ message: t("booked"), tone: ToastTone.Success });
      onBooked();
    },
  });
  return {
    slots: slots.data ?? [],
    isLoading: slots.isLoading,
    loadError: slots.error,
    book: (slotId: string) => book.mutate(slotId),
    isBooking: book.isPending,
    bookError: book.error,
  };
}
