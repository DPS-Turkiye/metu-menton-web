import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useFileDownload } from "@/hooks/use-file-download";
import { ToastTone } from "@/interfaces/toast";
import { ClientApiError } from "@/lib/client/api";
import type { ToastInput } from "@/stores/toast-store";
import { createTestQueryClient } from "@test/test-utils";

const showToast = vi.fn<(toast: ToastInput) => void>();
vi.mock("@/stores/toast-store", () => ({
  useToast: () => ({ showToast, dismiss: vi.fn() }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("useFileDownload", () => {
  beforeEach(() => vi.clearAllMocks());

  it("starts one save at a time: a second click while a file is on its way is ignored", async () => {
    let finish: () => void = () => undefined;
    const save = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = renderHook(() => useFileDownload(), { wrapper });

    // A double click: both in the same tick, before any render.
    act(() => {
      result.current.start("a", save);
      result.current.start("a", save);
    });
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.busyKey).toBe("a"));
    act(() => result.current.start("a", save));
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
    expect(result.current.busyKey).toBeNull();
    act(() => result.current.start("b", save));
    await waitFor(() => expect(result.current.busyKey).toBe("b"));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  });

  it("says why the backend refused the file", async () => {
    const { result } = renderHook(() => useFileDownload("Belge açılamadı."), {
      wrapper,
    });

    act(() =>
      result.current.start("a", () =>
        Promise.reject(new ClientApiError("Bu dosya artık yok.", 404)),
      ),
    );

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Bu dosya artık yok.",
        tone: ToastTone.Error,
      }),
    );
    expect(result.current.busyKey).toBeNull();
  });
});
