import axios from "axios";
import "server-only";

import { getBackendUrl } from "@/lib/const";
import type { BackendResponse } from "@/lib/server/api-response";

/**
 * A mail client's one-click unsubscribe (RFC 8058), passed on as it came. The mail's List-Unsubscribe header names
 * this site, so the request lands here; the backend path is public, since the link's token is the only proof, and
 * no credential goes with it.
 */
export async function forwardUnsubscribe(
  token: string,
): Promise<BackendResponse> {
  const response = await axios.post(
    `${getBackendUrl()}/api/email-center/unsubscribe`,
    undefined,
    { params: { token }, timeout: 15000, validateStatus: () => true },
  );
  return {
    data: response.data,
    headers: response.headers,
    status: response.status,
  };
}
