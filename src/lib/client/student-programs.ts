import type { StudentProgramKind } from "@/interfaces/program";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/** The student programs that run now; readable before sign-in, for the sign-up form. */
export async function getRunningStudentKinds(): Promise<StudentProgramKind[]> {
  const { running } = requireSuccess(
    await backendHttp.get<{ running: StudentProgramKind[] }>(
      "/api/programs/student-kinds",
    ),
  );
  return running;
}

/** Whether the signed-in student, whose ODTÜ login made the account, still has to say which program is theirs. */
export async function getProgramQuestionOpen(): Promise<boolean> {
  const { open } = requireSuccess(
    await backendHttp.get<{ open: boolean }>("/api/student/program-question"),
  );
  return open;
}

export async function answerProgramQuestion(iskurStudent: boolean) {
  requireSuccess(
    await backendHttp.put<{ open: boolean }>("/api/student/program-question", {
      iskurStudent,
    }),
  );
}

/** Moves a student of this program to the running program of the other kind; open work refuses it (409 blockers). */
export async function correctStudentKind(programId: string, userId: string) {
  requireSuccess(
    await backendHttp.post<unknown>(
      `/api/coordinator/programs/${encodeURIComponent(programId)}/students/${encodeURIComponent(userId)}/kind-correction`,
      {},
    ),
  );
}
