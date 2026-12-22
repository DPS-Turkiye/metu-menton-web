import type {
  CoordinatorWarning,
  HandleCoordinatorWarningInput,
} from "@/interfaces/coordinator-warning";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const BASE = "/api/coordinator/warnings";

/** The warnings of every program the caller runs, or only of `programId`, without the handled ones. */
export async function getCoordinatorWarnings(programId: string | null) {
  const scope = programId ? `?programId=${encodeURIComponent(programId)}` : "";
  return requireSuccess(
    await backendHttp.get<CoordinatorWarning[]>(`${BASE}${scope}`),
  );
}

/** Hides a warning for the program's coordinators for seven days, unless it gets worse. */
export async function handleCoordinatorWarning(
  input: HandleCoordinatorWarningInput,
) {
  return requireSuccess(await backendHttp.post<null>(`${BASE}/handled`, input));
}
