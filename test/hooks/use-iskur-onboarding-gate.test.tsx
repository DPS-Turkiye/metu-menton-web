import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

    vi.mocked(getIskurOnboarding).mockRejectedValueOnce(new Error("down"));
    const down = renderGate();
    await waitFor(() => expect(down.result.current.holding).toBe(false));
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
