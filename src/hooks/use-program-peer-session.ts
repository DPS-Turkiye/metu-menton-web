"use client";

import { useQuery } from "@tanstack/react-query";

import { getProgramPeerSession } from "@/lib/client/program-report";

/** The session Görüşmeler opened, read again so its report's state is the one the review screens go by. */
export function useProgramPeerSession(programId: string, meetingId: string) {
  return useQuery({
    queryKey: ["program-peer-session", programId, meetingId],
    queryFn: () => getProgramPeerSession(programId, meetingId),
  });
}
