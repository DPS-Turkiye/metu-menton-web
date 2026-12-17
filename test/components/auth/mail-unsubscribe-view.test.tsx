import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MailUnsubscribeView } from "@/components/auth/mail-unsubscribe-view";
import { ClientApiError } from "@/lib/client/api";
import { unsubscribeFromEmail } from "@/lib/client/mail-unsubscribe";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/mail-unsubscribe", () => ({
  unsubscribeFromEmail: vi.fn(),
}));

const TOKEN = `20000000-0000-4000-8000-000000000001.${"a".repeat(43)}`;
const TURN_OFF = { name: "E-posta bildirimlerini kapat" };

describe("MailUnsubscribeView", () => {
  beforeEach(() => vi.clearAllMocks());

  it("changes nothing until the button is pressed, then says mail is off", async () => {
    vi.mocked(unsubscribeFromEmail).mockResolvedValue(undefined);
    renderWithQueryClient(<MailUnsubscribeView token={TOKEN} />);

    expect(unsubscribeFromEmail).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", TURN_OFF));

    expect(unsubscribeFromEmail).toHaveBeenCalledWith(TOKEN, expect.anything());
    expect(await screen.findByRole("status")).toHaveTextContent(
      "hocam artık sana bildirim e-postası göndermeyecek",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says a link that cannot be a token is not valid, with no button", () => {
    renderWithQueryClient(<MailUnsubscribeView token="made-up" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Bu bağlantı geçerli değil.",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says the link is not valid when the backend refuses the token", async () => {
    vi.mocked(unsubscribeFromEmail).mockRejectedValue(
      new ClientApiError("Bu bağlantı geçerli değil.", 400),
    );
    renderWithQueryClient(<MailUnsubscribeView token={TOKEN} />);

    await userEvent.click(screen.getByRole("button", TURN_OFF));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Bu bağlantı geçerli değil.",
    );
  });

  it("keeps the button for another try when the backend fails", async () => {
    vi.mocked(unsubscribeFromEmail).mockRejectedValue(
      new ClientApiError("Sunucu hatası", 502),
    );
    renderWithQueryClient(<MailUnsubscribeView token={TOKEN} />);

    await userEvent.click(screen.getByRole("button", TURN_OFF));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Şu an olmadı. Biraz sonra tekrar dene.",
      ),
    );
    expect(screen.getByRole("button", TURN_OFF)).toBeEnabled();
  });
});
