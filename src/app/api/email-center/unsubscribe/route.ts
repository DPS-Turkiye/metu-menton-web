import { NextResponse, type NextRequest } from "next/server";

import { forwardUnsubscribe } from "@/lib/api/mail-unsubscribe";
import { unsubscribeToken } from "@/lib/mail-unsubscribe";
import { clientAddress, createRateLimiter } from "@/lib/server/rate-limit";

// A mailbox provider posts here from its own servers when someone presses its "Unsubscribe" button, signed out: the
// token is the only key, and the backend decides whether it is one. Only POST, so a scanner that opens the link
// changes nothing; answers are plain text, since no person reads them.
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

// Per address. A large provider posts everyone's requests from a few addresses, so the budget stops a flood, not
// a busy provider.
const UNSUBSCRIBES_PER_MINUTE = 300;
const takeTurn = createRateLimiter(UNSUBSCRIBES_PER_MINUTE, 60_000);

function plain(status: number, text: string) {
  return new NextResponse(text, {
    status,
    headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
  });
}

export async function POST(request: NextRequest) {
  const turn = takeTurn(clientAddress(request.headers));
  if (!turn.allowed) {
    const response = plain(429, "Too many requests");
    response.headers.set("Retry-After", String(turn.retryAfterSeconds));
    return response;
  }
  const token = unsubscribeToken(request.nextUrl.searchParams.get("token"));
  if (token === null) return plain(400, "Invalid link");
  try {
    const response = await forwardUnsubscribe(token);
    if (response.status >= 200 && response.status < 300) {
      return plain(200, "Unsubscribed");
    }
    if (response.status === 400) return plain(400, "Invalid link");
    return plain(502, "Unsubscribe unavailable");
  } catch (error) {
    console.error("Mail unsubscribe failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    return plain(502, "Unsubscribe unavailable");
  }
}
