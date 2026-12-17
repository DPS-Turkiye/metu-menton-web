import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST as unsubscribe } from "@/app/api/email-center/unsubscribe/route";
import { forwardUnsubscribe } from "@/lib/api/mail-unsubscribe";
import { backendResponse } from "@test/fixtures/route-handlers";

vi.mock("@/lib/api/mail-unsubscribe", () => ({
  forwardUnsubscribe: vi.fn(),
}));

const TOKEN = `20000000-0000-4000-8000-000000000001.${"a".repeat(43)}`;

function post(token: string | null, forwardedFor = "198.51.100.1") {
  const query = token === null ? "" : `?${new URLSearchParams({ token })}`;
  return unsubscribe(
    new NextRequest(`http://localhost/api/email-center/unsubscribe${query}`, {
      method: "POST",
      body: "List-Unsubscribe=One-Click",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-forwarded-for": forwardedFor,
      },
    }),
  );
}

describe("one-click unsubscribe (the open route a mailbox provider posts to)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("passes the token on and answers 200, uncached and unindexed", async () => {
    vi.mocked(forwardUnsubscribe).mockResolvedValue(backendResponse("", 204));

    const response = await post(TOKEN);

    expect(forwardUnsubscribe).toHaveBeenCalledWith(TOKEN);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  });

  it("refuses a link that cannot be a token without asking the backend", async () => {
    expect((await post(null)).status).toBe(400);
    expect((await post("not-a-token")).status).toBe(400);
    expect(forwardUnsubscribe).not.toHaveBeenCalled();
  });

  it("says the link is invalid when the backend does not know the token", async () => {
    vi.mocked(forwardUnsubscribe).mockResolvedValue(backendResponse("", 400));

    expect((await post(TOKEN)).status).toBe(400);
  });

  it("answers 502 when the backend fails or cannot be reached", async () => {
    vi.mocked(forwardUnsubscribe).mockResolvedValueOnce(
      backendResponse("", 500),
    );
    expect((await post(TOKEN)).status).toBe(502);

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(forwardUnsubscribe).mockRejectedValueOnce(new Error("down"));
    expect((await post(TOKEN)).status).toBe(502);
  });

  it("lets one address post 300 times a minute, then asks it to wait", async () => {
    vi.mocked(forwardUnsubscribe).mockResolvedValue(backendResponse("", 204));
    for (let i = 0; i < 300; i++) {
      expect((await post(TOKEN, "198.51.100.7")).status).toBe(200);
    }

    const refused = await post(TOKEN, "198.51.100.7");

    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await post(TOKEN, "198.51.100.8")).status).toBe(200);
  });
});
