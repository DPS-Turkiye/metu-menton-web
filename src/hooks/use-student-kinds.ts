"use client";

import { useQuery } from "@tanstack/react-query";

import { StudentProgramKind } from "@/interfaces/program";
import { getRunningStudentKinds } from "@/lib/client/student-programs";

export const STUDENT_KINDS_QUERY_KEY = ["student-kinds"] as const;

/** Which student programs run now; none until it is read, so nothing new is asked or offered before that. */
export function useStudentKinds() {
  const kinds = useQuery({
    queryKey: STUDENT_KINDS_QUERY_KEY,
    queryFn: getRunningStudentKinds,
  });
  const running = kinds.data ?? [];
  return {
    /** "Are you an İŞKUR student?" is only a question once a program outside İŞKUR runs. */
    asksAboutIskur: running.includes(StudentProgramKind.PeerMentoring),
    runs: (kind: StudentProgramKind) => running.includes(kind),
  };
}
