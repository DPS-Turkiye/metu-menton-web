import type { IskurInternList } from "@/interfaces/iskur-interns";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const base = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/iskur/interns`;

export async function getIskurInterns(programId: string) {
  return requireSuccess(
    await backendHttp.get<IskurInternList>(base(programId)),
  );
}

export async function addIskurInterns(programId: string, emails: string[]) {
  return requireSuccess(
    await backendHttp.post<IskurInternList>(base(programId), { emails }),
  );
}

export async function removeIskurIntern(programId: string, entryId: string) {
  return requireSuccess(
    await backendHttp.delete<IskurInternList>(
      `${base(programId)}/${encodeURIComponent(entryId)}`,
    ),
  );
}
