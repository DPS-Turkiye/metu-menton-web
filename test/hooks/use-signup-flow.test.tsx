import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { MentorRegistration, useSignupFlow } from "@/hooks/use-signup-flow";
import { UserRole } from "@/interfaces/session";
import { fetchAccountStatus } from "@/lib/client/auth";
import { currentFirebaseAccount, currentIdToken } from "@/lib/firebase/auth";
import { clientTextsIn } from "@test/client-texts";
import { InLocale } from "@test/test-utils";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("role=mentor&resume=1"),
}));
vi.mock("@/lib/firebase/auth", () => ({
  createFirebaseAccount: vi.fn(),
  currentFirebaseAccount: vi.fn(),
  currentIdToken: vi.fn(),
  isCurrentEmailVerified: vi.fn(),
}));
vi.mock("@/lib/client/auth", () => ({
  fetchAccountStatus: vi.fn(),
  registerMentor: vi.fn(),
}));

function inEnglish({ children }: { children: ReactNode }) {
  return <InLocale locale="en">{children}</InLocale>;
}

/** A mentor coming back to finish sign-up, signed in with a verified login. */
function resumingMentor(idToken: string | null) {
  clientTextsIn("en");
  vi.mocked(currentFirebaseAccount).mockResolvedValue({
    email: "deniz@example.com",
    fullName: "Deniz Yılmaz",
    verified: true,
  });
  vi.mocked(currentIdToken).mockResolvedValue(idToken);
}

describe("useSignupFlow in English", () => {
  it("says the session ended when the login has no token any more", async () => {
    resumingMentor(null);

    const { result } = renderHook(() => useSignupFlow(), {
      wrapper: inEnglish,
    });

    await waitFor(() =>
      expect(result.current.mentorRegistration).toBe(MentorRegistration.Error),
    );
    expect(result.current.mentorRegistrationError).toBe(
      "Your session has ended. Please sign in again.",
    );
  });

  it("says the address belongs to another kind of account", async () => {
    resumingMentor("token");
    vi.mocked(fetchAccountStatus).mockResolvedValue({
      role: UserRole.Mentee,
      fullName: "Deniz Yılmaz",
    } as Awaited<ReturnType<typeof fetchAccountStatus>>);

    const { result } = renderHook(() => useSignupFlow(), {
      wrapper: inEnglish,
    });

    await waitFor(() =>
      expect(result.current.mentorRegistration).toBe(MentorRegistration.Error),
    );
    expect(result.current.mentorRegistrationError).toBe(
      "This e-mail address is already registered with another account type.",
    );
  });
});
