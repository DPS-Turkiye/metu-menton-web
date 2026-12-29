import type { MentorProfile } from "@/interfaces/mentor";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

export async function getMentors() {
  return requireSuccess(await backendHttp.get<MentorProfile[]>("/api/mentors"));
}
