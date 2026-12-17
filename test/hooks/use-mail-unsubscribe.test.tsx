import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMailUnsubscribe } from "@/hooks/use-mail-unsubscribe";
import { MailUnsubscribeState } from "@/interfaces/mail-unsubscribe";
import { ClientApiError } from "@/lib/client/api";
import { unsubscribeFromEmail } from "@/lib/client/mail-unsubscribe";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/mail-unsubscribe", () => ({
  unsubscribeFromEmail: vi.fn(),
}));

const TOKEN = `20000000-0000-4000-8000-000000000001.${"a".repeat(43)}`;

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("useMailUnsubscribe", () => {
  beforeEach(() => vi.clearAllMocks());

  it("waits for the button and sends nothing on its own", () => {
    const { result } = renderHook(() => useMailUnsubscribe(TOKEN), {
      wrapper,
    });

    expect(result.current.state).toBe(MailUnsubscribeState.Ready);
    expect(unsubscribeFromEmail).not.toHaveBeenCalled();
  });

  it("shows the sending state, then done", async () => {
    let finish: () => void = () => undefined;
    vi.mocked(unsubscribeFromEmail).mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = renderHook(() => useMailUnsubscribe(TOKEN), {
      wrapper,
    });

    act(() => result.current.confirm());
    await waitFor(() =>
      expect(result.current.state).toBe(MailUnsubscribeState.Sending),
    );
    act(() => finish());

    await waitFor(() =>
      expect(result.current.state).toBe(MailUnsubscribeState.Done),
    );
    expect(unsubscribeFromEmail).toHaveBeenCalledWith(TOKEN, expect.anything());
  });

  it("reads a 400 as a bad link and anything else as a failure worth retrying", async () => {
    vi.mocked(unsubscribeFromEmail).mockRejectedValueOnce(
      new ClientApiError("Invalid link", 400),
    );
    const bad = renderHook(() => useMailUnsubscribe(TOKEN), { wrapper });
    act(() => bad.result.current.confirm());
    await waitFor(() =>
      expect(bad.result.current.state).toBe(MailUnsubscribeState.Invalid),
    );

    vi.mocked(unsubscribeFromEmail).mockRejectedValueOnce(
      new ClientApiError("Unavailable", 503),
    );
    const down = renderHook(() => useMailUnsubscribe(TOKEN), { wrapper });
    act(() => down.result.current.confirm());
    await waitFor(() =>
      expect(down.result.current.state).toBe(MailUnsubscribeState.Failed),
    );
  });

  it("treats a missing or malformed link as invalid and never calls the backend", () => {
    const { result } = renderHook(() => useMailUnsubscribe("nope"), {
      wrapper,
    });

    act(() => result.current.confirm());

    expect(result.current.state).toBe(MailUnsubscribeState.Invalid);
    expect(unsubscribeFromEmail).not.toHaveBeenCalled();
  });
});
