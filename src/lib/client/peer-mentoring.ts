import type { MentorAvailabilitySlot } from "@/interfaces/mentor";
import type {
  CreatePeerMentoringRequestInput,
  PeerCategoryCount,
  PeerMenteeProfile,
  PeerMentorCard,
  PeerMentorDetail,
  PeerMentorFilter,
  PeerMentoringRequest,
  PeerMentorMatches,
  PeerMentorProfile,
  PeerMentorProfileDraft,
  PeerRequestWindow,
  PeerSessionCancellation,
  PeerTopicCategory,
  SavedPeerMentorProfileDraft,
  SavePeerMentorIntakeInput,
  SavePeerMentorProfileInput,
} from "@/interfaces/peer-mentoring";
import { UserRole } from "@/interfaces/session";
import { ClientApiError, requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { peerMatchRequestParams } from "@/lib/peer-match";
import { peerMentorSearchParams } from "@/lib/peer-mentoring";
import type { PeerMatchAnswers } from "@/types/iskur-student";

// The backend takes the student (or peer mentor) from the session; nothing here names them.

export async function getPeerMentors(
  filter: PeerMentorFilter,
): Promise<PeerMentorCard[]> {
  return requireSuccess(
    await backendHttp.get<PeerMentorCard[]>("/api/peer-mentoring/mentors", {
      params: peerMentorSearchParams(filter),
    }),
  );
}

/** "Bana uygun mentoru bul": the best mentors for the answers; the backend stores nothing. */
export async function getPeerMatches(
  answers: PeerMatchAnswers,
): Promise<PeerMentorMatches> {
  return requireSuccess(
    await backendHttp.get<PeerMentorMatches>("/api/peer-mentoring/match", {
      params: peerMatchRequestParams(answers),
    }),
  );
}

export async function getPeerRequestWindow(): Promise<PeerRequestWindow> {
  return requireSuccess(
    await backendHttp.get<PeerRequestWindow>(
      "/api/peer-mentoring/request-window",
    ),
  );
}

/** One peer mentor of the student's program, or null when their directory doesn't list them. */
export async function getPeerMentor(
  mentorId: string,
): Promise<PeerMentorDetail | null> {
  try {
    return requireSuccess(
      await backendHttp.get<PeerMentorDetail>(
        `/api/peer-mentoring/mentors/${encodeURIComponent(mentorId)}`,
      ),
    );
  } catch (error) {
    // The backend answers 400 only for an id that isn't a uuid, which can't name a listed mentor either.
    if (
      error instanceof ClientApiError &&
      (error.status === 404 || error.status === 400)
    ) {
      return null;
    }
    throw error;
  }
}

/** One of the signed-in peer mentor's mentees, or null when this person is not. */
export async function getPeerMentee(
  menteeId: string,
): Promise<PeerMenteeProfile | null> {
  try {
    return requireSuccess(
      await backendHttp.get<PeerMenteeProfile>(
        `/api/peer-mentoring/mentees/${encodeURIComponent(menteeId)}`,
      ),
    );
  } catch (error) {
    // The backend answers 400 only for an id that isn't a uuid, which can't name a mentee either.
    if (
      error instanceof ClientApiError &&
      (error.status === 404 || error.status === 400)
    ) {
      return null;
    }
    throw error;
  }
}

/** Mentors per category active in the student's program. */
export async function getPeerMentorCounts(): Promise<PeerCategoryCount[]> {
  return requireSuccess(
    await backendHttp.get<PeerCategoryCount[]>(
      "/api/peer-mentoring/mentor-counts",
    ),
  );
}

/** The active categories of the student's program, or (as a peer mentor) of the programs they mentor in. */
export async function getPeerCategories(
  side: UserRole.Mentee | UserRole.Mentor = UserRole.Mentee,
): Promise<PeerTopicCategory[]> {
  return requireSuccess(
    await backendHttp.get<PeerTopicCategory[]>(
      "/api/peer-mentoring/categories",
      side === UserRole.Mentor
        ? { params: { as: UserRole.Mentor } }
        : undefined,
    ),
  );
}

export async function getPeerMentoringRequests(): Promise<
  PeerMentoringRequest[]
> {
  return requireSuccess(
    await backendHttp.get<PeerMentoringRequest[]>(
      "/api/peer-mentoring/requests",
    ),
  );
}

/** The free times a student may pick for a first meeting with one of their program's peer mentors. */
export async function getPeerMentorSlots(
  mentorId: string,
): Promise<MentorAvailabilitySlot[]> {
  return requireSuccess(
    await backendHttp.get<MentorAvailabilitySlot[]>(
      `/api/peer-mentoring/mentors/${encodeURIComponent(mentorId)}/slots`,
    ),
  );
}

/** The mentor's times a matched pair may still meet in, for "Başka saat öner". */
export async function getPeerProposalSlots(
  requestId: string,
): Promise<MentorAvailabilitySlot[]> {
  return requireSuccess(
    await backendHttp.get<MentorAvailabilitySlot[]>(
      `/api/peer-mentoring/requests/${encodeURIComponent(requestId)}/proposals/slots`,
    ),
  );
}

/** "Başka saat öner": the other student confirms the new time through the meeting proposals. */
export async function suggestPeerSessionTime(
  requestId: string,
  slotId: string,
): Promise<void> {
  requireSuccess(
    await backendHttp.post<undefined>(
      `/api/peer-mentoring/requests/${encodeURIComponent(requestId)}/proposals`,
      { slotId },
    ),
  );
}

export async function createPeerMentoringRequest(
  input: CreatePeerMentoringRequestInput,
): Promise<PeerMentoringRequest> {
  return requireSuccess(
    await backendHttp.post<PeerMentoringRequest>(
      "/api/peer-mentoring/requests",
      input,
    ),
  );
}

/** Ends the caller's accepted peer mentoring, as mentor or mentee; its sessions still to come are cancelled. */
export async function cancelPeerMentoring(
  requestId: string,
  reason: string | null,
): Promise<PeerMentoringRequest> {
  return requireSuccess(
    await backendHttp.post<PeerMentoringRequest>(
      `/api/peer-mentoring/requests/${encodeURIComponent(requestId)}/cancellation`,
      { reason },
    ),
  );
}

/** Cancels one peer session that has not started yet, for the reason picked; the mentoring goes on. */
export async function cancelPeerSession(
  meetingId: string,
  cancellation: PeerSessionCancellation,
): Promise<void> {
  requireSuccess(
    await backendHttp.post<undefined>(
      `/api/peer-mentoring/appointments/${encodeURIComponent(meetingId)}/cancellation`,
      cancellation,
    ),
  );
}

/** Requests other students sent to the signed-in peer mentor. */
export async function getReceivedPeerRequests(): Promise<
  PeerMentoringRequest[]
> {
  return requireSuccess(
    await backendHttp.get<PeerMentoringRequest[]>(
      "/api/peer-mentoring/requests",
      { params: { as: UserRole.Mentor } },
    ),
  );
}

/** The signed-in peer mentor's profile, or null before the wizard has published one. */
export async function getPeerMentorProfile(): Promise<PeerMentorProfile | null> {
  try {
    return requireSuccess(
      await backendHttp.get<PeerMentorProfile>("/api/peer-mentoring/profile"),
    );
  } catch (error) {
    if (error instanceof ClientApiError && error.status === 404) return null;
    throw error;
  }
}

export async function savePeerMentorProfile(
  input: SavePeerMentorProfileInput,
): Promise<PeerMentorProfile> {
  return requireSuccess(
    await backendHttp.put<PeerMentorProfile>(
      "/api/peer-mentoring/profile",
      input,
    ),
  );
}

export async function savePeerMentorIntake(
  input: SavePeerMentorIntakeInput,
): Promise<PeerMentorProfile> {
  return requireSuccess(
    await backendHttp.put<PeerMentorProfile>(
      "/api/peer-mentoring/profile/intake",
      input,
    ),
  );
}

/** The student's unfinished wizard, or null when there is none. */
export async function getPeerMentorDraft(): Promise<SavedPeerMentorProfileDraft | null> {
  try {
    return requireSuccess(
      await backendHttp.get<SavedPeerMentorProfileDraft>(
        "/api/peer-mentoring/profile/draft",
      ),
    );
  } catch (error) {
    if (error instanceof ClientApiError && error.status === 404) return null;
    throw error;
  }
}

export async function savePeerMentorDraft(
  draft: PeerMentorProfileDraft,
): Promise<SavedPeerMentorProfileDraft> {
  return requireSuccess(
    await backendHttp.put<SavedPeerMentorProfileDraft>(
      "/api/peer-mentoring/profile/draft",
      { draft },
    ),
  );
}

export async function deletePeerMentorDraft(): Promise<void> {
  requireSuccess(
    await backendHttp.delete<undefined>("/api/peer-mentoring/profile/draft"),
  );
}
