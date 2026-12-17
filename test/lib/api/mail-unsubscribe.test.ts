import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { forwardUnsubscribe } from "@/lib/api/mail-unsubscribe";
import { getBackendUrl } from "@/lib/const";

vi.mock("axios", () => ({ default: { post: vi.fn() } }));

const TOKEN = `20000000-0000-4000-8000-000000000001.${"a".repeat(43)}`;

describe("forwardUnsubscribe", () => {
  beforeEach(() => vi.clearAllMocks());

  it("posts the token to the backend with no credential and passes any status back", async () => {
    vi.mocked(axios.post).mockResolvedValue({
      data: { message: "Invalid link" },
      headers: {},
      status: 400,
    });

    const response = await forwardUnsubscribe(TOKEN);

    expect(response.status).toBe(400);
    expect(axios.post).toHaveBeenCalledWith(
      `${getBackendUrl()}/api/email-center/unsubscribe`,
      undefined,
      expect.objectContaining({ params: { token: TOKEN } }),
    );
    const config = vi.mocked(axios.post).mock.calls.at(0)?.[2];
    expect(config?.auth).toBeUndefined();
    expect(config?.headers).toBeUndefined();
    expect(config?.validateStatus?.(500)).toBe(true);
  });
});
