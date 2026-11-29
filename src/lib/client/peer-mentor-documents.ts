import type {
  AddPeerMentorLinkInput,
  PeerDocumentVisibility,
  PeerEvidenceType,
  PeerMentorDocument,
  PeerMentorFormDocument,
  UsePeerMentorFormDocumentInput,
} from "@/interfaces/peer-mentor-documents";
import { ClientApiError, requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { postUpload } from "@/lib/client/documents";
import { downloadBackendFile } from "@/lib/client/download";
import { UPLOAD_TIMEOUT_MS } from "@/lib/http-client";

// The backend takes the peer mentor (or viewer) from the session and decides who may see which document.
const PROFILE_DOCUMENTS = "/api/peer-mentoring/profile/documents";
/** The CV and transcript the student sent with the İŞKUR form, which the profile may reuse without a new upload. */
const FORM_DOCUMENTS = "/api/peer-mentoring/profile/form-documents";

function documentUrl(documentId: string) {
  return `${PROFILE_DOCUMENTS}/${encodeURIComponent(documentId)}`;
}

export async function getOwnPeerMentorDocuments(): Promise<
  PeerMentorDocument[]
> {
  return requireSuccess(
    await backendHttp.get<PeerMentorDocument[]>(PROFILE_DOCUMENTS),
  );
}

export function uploadPeerMentorDocument(
  file: File,
  evidenceType: PeerEvidenceType,
  visibility: PeerDocumentVisibility,
): Promise<PeerMentorDocument> {
  const data = new FormData();
  data.set("file", file);
  data.set("evidenceType", evidenceType);
  data.set("visibility", visibility);
  return postUpload<PeerMentorDocument>(PROFILE_DOCUMENTS, data);
}

export async function getPeerMentorFormDocuments(): Promise<
  PeerMentorFormDocument[]
> {
  return requireSuccess(
    await backendHttp.get<PeerMentorFormDocument[]>(FORM_DOCUMENTS),
  );
}

/** The backend copies the form's file into the profile, so this can take as long as an upload. */
export async function addPeerMentorFormDocument(
  input: UsePeerMentorFormDocumentInput,
): Promise<PeerMentorDocument> {
  return requireSuccess(
    await backendHttp.post<PeerMentorDocument>(FORM_DOCUMENTS, input, {
      timeout: UPLOAD_TIMEOUT_MS,
    }),
  );
}

export async function addPeerMentorLink(
  input: AddPeerMentorLinkInput,
): Promise<PeerMentorDocument> {
  return requireSuccess(
    await backendHttp.post<PeerMentorDocument>(
      "/api/peer-mentoring/profile/links",
      input,
    ),
  );
}

export async function updatePeerMentorDocumentVisibility(
  documentId: string,
  visibility: PeerDocumentVisibility,
): Promise<PeerMentorDocument> {
  return requireSuccess(
    await backendHttp.patch<PeerMentorDocument>(documentUrl(documentId), {
      visibility,
    }),
  );
}

export async function deletePeerMentorDocument(
  documentId: string,
): Promise<void> {
  requireSuccess(await backendHttp.delete<null>(documentUrl(documentId)));
}

/** What the student may see of a mentor's evidence: nothing (an empty list) when the backend says 404. */
export async function getPeerMentorDocuments(
  mentorId: string,
): Promise<PeerMentorDocument[]> {
  try {
    return requireSuccess(
      await backendHttp.get<PeerMentorDocument[]>(
        `/api/peer-mentoring/mentors/${encodeURIComponent(mentorId)}/documents`,
      ),
    );
  } catch (error) {
    if (error instanceof ClientApiError && error.status === 404) return [];
    throw error;
  }
}

/**
 * "Görüntüle": fetches the file and saves it, under the backend's name for it when it gives one. It is never opened
 * in this origin, only handed to the browser as a download.
 */
export async function downloadPeerMentorDocument(
  documentId: string,
  filename: string,
): Promise<void> {
  await downloadBackendFile(
    `/api/peer-mentoring/documents/${encodeURIComponent(documentId)}/content`,
    {},
    filename,
  );
}
