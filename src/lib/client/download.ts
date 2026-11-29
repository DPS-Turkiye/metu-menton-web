import type { AxiosResponse } from "axios";

import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { attachmentFilename } from "@/lib/content-disposition";

/**
 * A refused download still answers JSON, but asked for as a blob it arrives as one; read it back so
 * requireSuccess can show the backend's reason.
 */
async function withReadableFailure(
  response: AxiosResponse<Blob>,
): Promise<AxiosResponse<unknown>> {
  if (
    (response.status >= 200 && response.status < 300) ||
    !(response.data instanceof Blob)
  ) {
    return response;
  }
  try {
    return { ...response, data: JSON.parse(await response.data.text()) };
  } catch {
    return { ...response, data: null };
  }
}

const PDF = "application/pdf";

/**
 * A PDF stays one; anything else is handed over as opaque bytes. A blob URL belongs to this origin, so a browser
 * that opened a saved file instead of saving it must never render someone's upload as a page of this app.
 */
function savedType(type: string) {
  return type.split(";")[0]?.trim().toLowerCase() === PDF
    ? PDF
    : "application/octet-stream";
}

/** Hands a file to the browser to save under `filename`; `type` is what the backend said the file is. */
export function saveFile(file: Blob, filename: string, type = file.type) {
  const url = URL.createObjectURL(new Blob([file], { type: savedType(type) }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Not in the same tick: some browsers start the save only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Fetches a file the backend sends as an attachment and saves it. The backend's own name wins when its
 * Content-Disposition header is readable; `fallbackName` is the same name built here.
 */
export async function downloadBackendFile(
  url: string,
  params: Record<string, string>,
  fallbackName: string,
) {
  const response = await backendHttp.get<Blob>(url, {
    params,
    responseType: "blob",
  });
  // Throws the backend's reason for a refusal; on success the body is the file.
  requireSuccess(await withReadableFailure(response));
  const type: unknown = response.headers["content-type"];
  saveFile(
    response.data,
    attachmentFilename(response.headers["content-disposition"]) ?? fallbackName,
    typeof type === "string" ? type : response.data.type,
  );
}
