import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { iskurOnboardingQueryKey } from "@/hooks/use-iskur-onboarding";
import { useIskurOnboardingGate } from "@/hooks/use-iskur-onboarding-gate";
import { ClientApiError } from "@/lib/client/api";
import { getIskurOnboarding } from "@/lib/client/iskur-onboarding";
import {
  ISKUR_ONBOARDING_HREF,
  ISKUR_ONBOARDING_LATER_COOKIE,
} from "@/lib/iskur-onboarding";
import {
  completeForm,
  emptyForm,
  onboarding,
} from "@test/fixtures/iskur-onboarding";
import { queryWrapper } from "@test/fixtures/query-wrapper";

const replace = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/client/iskur-onboarding", () => ({
  getIskurOnboarding: vi.fn(),
}));

function renderGate() {
  const { wrapper } = queryWrapper();
  return renderHook(() => useIskurOnboardingGate(), { wrapper });
}

function clearLaterCookie() {
  document.cookie = `${ISKUR_ONBOARDING_LATER_COOKIE}=; path=/; max-age=0`;
}

describe("useIskurOnboardingGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearLaterCookie();
  });
  afterEach(clearLaterCookie);

  it("holds the page and sends an intern with an unsent form to onboarding", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding(emptyForm()));
    const { result } = renderGate();
    expect(result.current.holding).toBe(true);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(ISKUR_ONBOARDING_HREF),
    );
    expect(replace).toHaveBeenCalledTimes(1);
    expect(result.current.holding).toBe(true);
  });

  it("asks again when the first read fails for a passing reason, and holds the page meanwhile", async () => {
    vi.mocked(getIskurOnboarding)
      .mockRejectedValueOnce(new ClientApiError("Too many requests", 429))
      .mockResolvedValueOnce(onboarding(emptyForm()));
    const { result } = renderGate();
    await waitFor(() => expect(getIskurOnboarding).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(ISKUR_ONBOARDING_HREF),
    );
    expect(result.current.holding).toBe(true);
  });

  it("lets an intern who sent the form through", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(
      onboarding(completeForm({ submittedAt: "2026-11-19T10:00:00Z" })),
    );
    const { result } = renderGate();
    await waitFor(() => expect(result.current.holding).toBe(false));
    expect(replace).not.toHaveBeenCalled();
  });

  it("lets a student who is not an intern through, and anyone when the backend fails", async () => {
    vi.mocked(getIskurOnboarding).mockRejectedValueOnce(
      new ClientApiError("Not found", 404),
    );
    const notIntern = renderGate();
    await waitFor(() => expect(notIntern.result.current.holding).toBe(false));
    // A 404 is an answer, not a failure: it is not asked again.
    expect(getIskurOnboarding).toHaveBeenCalledTimes(1);

    vi.mocked(getIskurOnboarding).mockRejectedValue(new Error("down"));
    const down = renderGate();
    await waitFor(() => expect(down.result.current.holding).toBe(false), {
      timeout: 3_000,
    });
    expect(getIskurOnboarding).toHaveBeenCalledTimes(4);
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not hold the page again when a form it could not read is fetched again", async () => {
    vi.mocked(getIskurOnboarding).mockRejectedValue(
      new ClientApiError("Not found", 404),
    );
    const { queryClient, wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurOnboardingGate(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.holding).toBe(false));

    // Another screen on the page (the mentor hours editor) reads the same form and refetches it.
    let finishRefetch: (error: Error) => void = () => undefined;
    vi.mocked(getIskurOnboarding).mockReturnValueOnce(
      new Promise((_, reject) => {
        finishRefetch = reject;
      }),
    );
    const refetch = queryClient.refetchQueries({
      queryKey: iskurOnboardingQueryKey,
    });
    await waitFor(() => expect(getIskurOnboarding).toHaveBeenCalledTimes(2));
    expect(result.current.holding).toBe(false);
    finishRefetch(new ClientApiError("Not found", 404));
    await refetch;
    expect(result.current.holding).toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });

  it('asks nothing until the browser closes after "Sonra hatırlat"', () => {
    document.cookie = `${ISKUR_ONBOARDING_LATER_COOKIE}=1; path=/`;
    const { result } = renderGate();
    expect(result.current.holding).toBe(false);
    expect(getIskurOnboarding).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
