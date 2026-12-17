import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import UnsubscribePage, { metadata } from "@/app/unsubscribe/page";

vi.mock("@/components/auth/mail-unsubscribe-view", () => ({
  MailUnsubscribeView: ({ token }: { token: string | null }) => (
    <p>token: {String(token)}</p>
  ),
}));

describe("the unsubscribe page", () => {
  it("hands the link's token to the view, and nothing for a repeated one", async () => {
    render(
      await UnsubscribePage({ searchParams: Promise.resolve({ token: "t" }) }),
    );
    expect(screen.getByText("token: t")).toBeInTheDocument();

    render(
      await UnsubscribePage({
        searchParams: Promise.resolve({ token: ["a", "b"] }),
      }),
    );
    expect(screen.getByText("token: null")).toBeInTheDocument();
  });

  it("keeps the token out of Referer headers and search engines", () => {
    expect(metadata.referrer).toBe("no-referrer");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
