import type {
  PrismLink,
  SaveTrainingInput,
  StudentTraining,
  TrainingAttemptResult,
  TrainingModuleForEditor,
  TrainingQuiz,
} from "@/interfaces/training";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const editorUrl = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/training`;

export async function getTrainingForEditor(programId: string) {
  return requireSuccess(
    await backendHttp.get<TrainingModuleForEditor>(editorUrl(programId)),
  );
}

export async function putTraining(programId: string, input: SaveTrainingInput) {
  return requireSuccess(
    await backendHttp.put<TrainingModuleForEditor>(editorUrl(programId), input),
  );
}

export async function getStudentTraining() {
  return requireSuccess(
    await backendHttp.get<StudentTraining>("/api/training/peer"),
  );
}

export async function postVideoWatched() {
  return requireSuccess(
    await backendHttp.post<StudentTraining>("/api/training/peer/video-watched"),
  );
}

export async function getTrainingQuiz() {
  return requireSuccess(
    await backendHttp.get<TrainingQuiz>("/api/training/peer/quiz"),
  );
}

export async function postTrainingAttempt(
  version: number,
  answers: Record<string, number>,
) {
  return requireSuccess(
    await backendHttp.post<TrainingAttemptResult>(
      "/api/training/peer/attempts",
      {
        version,
        answers,
      },
    ),
  );
}

export async function getPrismLink(programId: string) {
  return requireSuccess(
    await backendHttp.get<PrismLink>(`${editorUrl(programId)}/prism`),
  );
}

export async function putPrismLink(programId: string, url: string) {
  return requireSuccess(
    await backendHttp.put<PrismLink>(`${editorUrl(programId)}/prism`, { url }),
  );
}

export async function postPrismCompleted() {
  return requireSuccess(
    await backendHttp.post<StudentTraining>(
      "/api/training/peer/prism-completed",
    ),
  );
}
