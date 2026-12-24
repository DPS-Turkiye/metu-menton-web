import type { AxiosResponse } from "axios";

import { clientText } from "@/i18n/client-texts";
import type { DocumentKind } from "@/interfaces/startup-document";
import {
  ClientApiError,
  ClientErrorCode,
  requireSuccess,
} from "@/lib/client/api";
import { backendHttp, withToken } from "@/lib/client/backend-http";
import { getPublicBackendUrl } from "@/lib/const";
import { currentIdToken } from "@/lib/firebase/auth";
import { UPLOAD_TIMEOUT_MS } from "@/lib/http-client";

export type StoredDocument = {
  id: string;
  kind: DocumentKind;
  originalFilename: string;
  sizeBytes: number;
};

/** The backend's own words for a refused file, and the `clientErrors` text that says it to the reader. */
const UPLOAD_ERROR_KEYS: Partial<
  Record<string, Parameters<typeof clientText>[0]>
> = {
  "The file is too large.": "uploadTooLarge",
  "Please upload a PDF, DOCX or XLSX file.": "uploadDocumentOnly",
  "Please upload a PDF.": "uploadPdfOnly",
  "Please upload a PNG, JPG or WebP image.": "uploadImageOnly",
  "Please upload a PNG, JPG, or WebP image.": "uploadImageOnly",
  "A file is required.": "uploadEmpty",
  "The uploaded file could not be read.": "uploadUnreadable",
  "The uploaded PDF is invalid.": "uploadPdfBroken",
  "The uploaded image is invalid.": "uploadImageBroken",
};

/**
 * requireSuccess hides English server messages behind a generic "check the
 * fields" text, which is wrong for a refused file, so the reason is read first.
 */
function uploaded<T>(response: AxiosResponse<T>) {
  const body = response.data as unknown;
  const reason =
    response.status >= 400 &&
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof body.message === "string"
      ? UPLOAD_ERROR_KEYS[body.message.trim()]
      : undefined;
  if (reason) throw new ClientApiError(clientText(reason), response.status);
  return requireSuccess(response);
}

/**
 * Uploads the form straight to the backend at `path`, with upload progress and
 * stall detection that the session-cookie client does not give. Always resolves a
 * fresh Firebase token when the caller doesn't already have one on hand,
 * rather than requiring every call site to plumb it through.
 */
export async function postUpload<T>(
  path: string,
  data: FormData,
  idToken?: string,
): Promise<T> {
  const token = idToken ?? (await currentIdToken());
  if (!token) {
    throw new Error(clientText("sessionExpired"));
  }

  const post = (url: string) =>
    backendHttp.post<T>(url, data, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: UPLOAD_TIMEOUT_MS,
    });

  try {
    return uploaded(await post(`${getPublicBackendUrl()}${path}`));
  } catch (error) {
    if (
      error instanceof ClientApiError &&
      error.code === ClientErrorCode.Network
    ) {
      throw new ClientApiError(
        clientText("uploadUnreachable"),
        0,
        ClientErrorCode.Network,
      );
    }
    throw error;
  }
}

export async function uploadDocument(
  file: File,
  kind: DocumentKind,
  idToken?: string,
  meetingId?: string,
) {
  const data = new FormData();
  data.set("file", file);
  data.set("kind", kind);
  if (meetingId) data.set("meetingId", meetingId);
  return postUpload<StoredDocument>("/api/documents", data, idToken);
}

/** The signed-in person's own files, newest first, through their session. */
export async function listOwnDocuments() {
  return requireSuccess(
    await backendHttp.get<StoredDocument[]>("/api/documents"),
  );
}

/**
 * A brand-new signup has no account yet, so the backend 401s and that means
 * "nothing stored" rather than an error worth surfacing.
 */
export async function listDocuments(
  idToken: string,
): Promise<StoredDocument[]> {
  const response = await backendHttp.get<StoredDocument[]>(
    "/api/documents",
    withToken(idToken),
  );
  return response.status === 200 ? response.data : [];
}
