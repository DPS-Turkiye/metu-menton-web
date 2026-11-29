import type { BackendUser } from "@/interfaces/session";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp, signedInUserId } from "@/lib/client/backend-http";
import { featureList } from "@/lib/program-features";

/**
 * The signed-in person's semester features, read live from their account (a launch or an admin's move changes the
 * semester after sign-in); [] when they are in no semester, null when the backend does not say.
 */
export async function getMyProgramFeatures() {
  const userId = await signedInUserId();
  const user = requireSuccess(
    await backendHttp.get<BackendUser>(
      `/api/users/${encodeURIComponent(userId)}`,
    ),
  );
  return featureList(user.programFeatures);
}
