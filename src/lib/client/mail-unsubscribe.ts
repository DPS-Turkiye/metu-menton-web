import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/** Turns off every e-mail that can be turned off for the account the mail's link was made for; no sign-in. */
export async function unsubscribeFromEmail(token: string) {
  requireSuccess(
    await backendHttp.post<void>("/api/email-center/unsubscribe", undefined, {
      params: { token },
    }),
  );
}
