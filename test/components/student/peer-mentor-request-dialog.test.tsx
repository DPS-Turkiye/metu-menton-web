import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerMentorRequestDialog } from "@/components/student/peer-mentor-request-dialog";
import {
  PEER_MENTOR_SLOTS_QUERY_KEY,
  PEER_REQUEST_WINDOW_QUERY_KEY,
} from "@/hooks/use-peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { ClientApiError } from "@/lib/client/api";
import {
  createPeerMentoringRequest,
  getPeerMentorSlots,
} from "@/lib/client/peer-mentoring";
import {
  addPeerMentoringRequestFixture,
  PEER_MENTORS_FIXTURE,
  peerMentorSlotsFixture,
  resetPeerMentoringFixtures,
} from "@test/fixtures/peer-mentoring";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerMentorSlots: vi.fn(),
  getPeerRequestWindow: vi.fn(),
  createPeerMentoringRequest: vi.fn(async (input) =>
    structuredClone(addPeerMentoringRequestFixture(input)),
  ),
}));

const MENTOR = PEER_MENTORS_FIXTURE[0]!;
const MESSAGE = "Staj başvurusu için CV'mi birlikte gözden geçirebilir miyiz?";

beforeEach(() => {
  vi.clearAllMocks();
  resetPeerMentoringFixtures();
  vi.mocked(getPeerMentorSlots).mockImplementation(async () =>
    peerMentorSlotsFixture(),
  );
});

function renderDialog() {
  return renderDialogWithClient().dialog;
}

function renderDialogWithClient() {
  const { queryClient } = renderWithQueryClient(
    <PeerMentorRequestDialog mentor={MENTOR} onClose={vi.fn()} />,
  );
  return {
    queryClient,
    dialog: screen.getByRole("dialog", { name: "Mentorluk talebi gönder" }),
  };
}

describe("PeerMentorRequestDialog", () => {
  it("offers the mentor's free times by day and sends the picked one with the request", async () => {
    const user = userEvent.setup();
    const dialog = renderDialog();

    const days = await within(dialog).findByRole("group", { name: "Gün seç" });
    expect(
      within(days)
        .getAllByRole("button")
        .map((day) => day.textContent),
    ).toEqual(["18 Çar", "20 Cum"]);
    const wednesday = within(dialog).getByRole("group", {
      name: "18 Çar saatleri",
    });
    expect(
      within(wednesday)
        .getAllByRole("button")
        .map((time) => time.textContent),
    ).toEqual(["17:00 · 30 dk", "17:30 · 30 dk"]);

    await user.click(within(days).getByRole("button", { name: "20 Cum" }));
    const friday = within(dialog).getByRole("group", {
      name: "20 Cum saatleri",
    });
    const four = within(friday).getByRole("button", { name: "16:00 · 30 dk" });
    await user.click(four);
    expect(four).toHaveAttribute("aria-pressed", "true");
    // The pick stays in sight while another day's times are open.
    await user.click(within(days).getByRole("button", { name: "18 Çar" }));
    expect(
      within(dialog).getByText("Seçtiğin saat: Cum 20 Kas · 16:00"),
    ).toBeVisible();

    await user.type(within(dialog).getByLabelText("Kısa mesaj"), MESSAGE);
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    );

    await waitFor(() =>
      expect(createPeerMentoringRequest).toHaveBeenCalledWith({
        mentorId: MENTOR.mentorId,
        category: MENTOR.categories[0],
        message: MESSAGE,
        slotId: "fixture-slot-3",
        format: PeerMeetingFormat.Online,
      }),
    );
    const sent = await screen.findByRole("dialog", {
      name: "Talebin iletildi",
    });
    expect(within(sent).getByText("İlk görüşme")).toBeVisible();
    expect(within(sent).getByText("Çevrim içi")).toBeVisible();
    expect(within(sent).getByText("Cum 20 Kas · 16:00")).toBeVisible();
    expect(
      within(sent).getByRole("region", { name: "Sonra ne olur?" }),
    ).toHaveTextContent("Kabul ederse seçtiğin saat Randevularım'a eklenir.");
  });

  it("offers online only when the mentor names no place to meet", async () => {
    const dialog = renderDialog();
    const format = await within(dialog).findByRole("group", {
      name: "Görüşme biçimi",
    });

    expect(within(format).queryByRole("button")).toBeNull();
    expect(within(format).getByText("Çevrim içi")).toBeVisible();
    expect(format).toHaveAccessibleDescription(
      `${MENTOR.fullName} yalnızca çevrim içi görüşüyor.`,
    );
  });

  it("sends face to face at the mentor's place when picked", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <PeerMentorRequestDialog
        mentor={{ ...MENTOR, meetingPlace: "Kütüphane, 2. kat" }}
        onClose={vi.fn()}
      />,
    );
    const dialog = screen.getByRole("dialog", {
      name: "Mentorluk talebi gönder",
    });
    const format = await within(dialog).findByRole("group", {
      name: "Görüşme biçimi",
    });
    const inPerson = within(format).getByRole("button", {
      name: "Yüz yüze · Kütüphane, 2. kat",
    });
    expect(
      within(format).getByRole("button", { name: "Çevrim içi" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(inPerson);
    expect(inPerson).toHaveAttribute("aria-pressed", "true");
    expect(format).toHaveAccessibleDescription(
      "Görüşme Kütüphane, 2. kat konumunda yüz yüze olur.",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "17:00 · 30 dk" }),
    );
    await user.type(within(dialog).getByLabelText("Kısa mesaj"), MESSAGE);
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    );

    await waitFor(() =>
      expect(createPeerMentoringRequest).toHaveBeenCalledWith(
        expect.objectContaining({ format: PeerMeetingFormat.InPerson }),
      ),
    );
    const sent = await screen.findByRole("dialog", {
      name: "Talebin iletildi",
    });
    expect(
      within(sent).getByText("Yüz yüze · Kütüphane, 2. kat"),
    ).toBeVisible();
  });

  it("sends online when the mentor stops offering face to face while it is picked", async () => {
    const user = userEvent.setup();
    const withPlace = { ...MENTOR, meetingPlace: "Kütüphane, 2. kat" };
    const { rerender } = renderWithQueryClient(
      <PeerMentorRequestDialog mentor={withPlace} onClose={vi.fn()} />,
    );
    const dialog = screen.getByRole("dialog", {
      name: "Mentorluk talebi gönder",
    });
    await user.click(
      await within(dialog).findByRole("button", {
        name: "Yüz yüze · Kütüphane, 2. kat",
      }),
    );

    rerender(
      <PeerMentorRequestDialog
        mentor={{ ...MENTOR, meetingPlace: null }}
        onClose={vi.fn()}
      />,
    );
    const format = within(dialog).getByRole("group", {
      name: "Görüşme biçimi",
    });
    expect(within(format).getByText("Çevrim içi")).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "17:00 · 30 dk" }),
    );
    await user.type(within(dialog).getByLabelText("Kısa mesaj"), MESSAGE);
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    );

    await waitFor(() =>
      expect(createPeerMentoringRequest).toHaveBeenCalledWith(
        expect.objectContaining({ format: PeerMeetingFormat.Online }),
      ),
    );
  });

  it("asks for a time before sending", async () => {
    const user = userEvent.setup();
    const dialog = renderDialog();
    await within(dialog).findByRole("group", { name: "Gün seç" });

    await user.type(within(dialog).getByLabelText("Kısa mesaj"), MESSAGE);
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    );

    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Bir görüşme saati seç.",
    );
    expect(createPeerMentoringRequest).not.toHaveBeenCalled();

    // Picking a time clears the message.
    await user.click(
      within(dialog).getByRole("button", { name: "17:00 · 30 dk" }),
    );
    expect(within(dialog).queryByRole("alert")).toBeNull();
  });

  it("says the mentor has no free time and keeps the request from being sent", async () => {
    vi.mocked(getPeerMentorSlots).mockResolvedValueOnce([]);
    const dialog = renderDialog();

    expect(
      await within(dialog).findByText(
        `${MENTOR.fullName} şu an boş saat açmamış. Saat açtığında talep gönderebilirsin; dilersen başka bir mentora bak.`,
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    ).toBeDisabled();
  });

  it("says when the free times can't be loaded, and doesn't send without them", async () => {
    vi.mocked(getPeerMentorSlots).mockRejectedValueOnce(new Error("down"));
    const dialog = renderDialog();

    expect(
      await within(dialog).findByText(
        "Boş saatler yüklenemedi. Biraz sonra yeniden dene.",
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    ).toBeDisabled();
  });

  it("shows why a time just taken by someone else failed and reloads the free times", async () => {
    vi.mocked(createPeerMentoringRequest).mockRejectedValueOnce(
      new ClientApiError(
        "Bu saat artık müsait değil. Mentorun boş saatlerinden başka birini seç.",
        409,
      ),
    );
    const user = userEvent.setup();
    const dialog = renderDialog();
    await user.click(
      await within(dialog).findByRole("button", { name: "17:00 · 30 dk" }),
    );
    await user.type(within(dialog).getByLabelText("Kısa mesaj"), MESSAGE);
    // The reload no longer has 17:00.
    vi.mocked(getPeerMentorSlots).mockResolvedValueOnce(
      peerMentorSlotsFixture().slice(1),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Bu saat artık müsait değil.",
    );
    await waitFor(() => expect(getPeerMentorSlots).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        within(dialog).queryByRole("button", { name: "17:00 · 30 dk" }),
      ).toBeNull(),
    );
    expect(
      within(dialog).getByRole("button", { name: "17:30 · 30 dk" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("reads again whether requests are open when a request is refused", async () => {
    vi.mocked(createPeerMentoringRequest).mockRejectedValueOnce(
      new ClientApiError("Talepler kapalı.", 409),
    );
    const user = userEvent.setup();
    const { dialog, queryClient } = renderDialogWithClient();
    queryClient.setQueryData(PEER_REQUEST_WINDOW_QUERY_KEY, { open: true });
    await user.click(
      await within(dialog).findByRole("button", { name: "17:00 · 30 dk" }),
    );
    await user.type(within(dialog).getByLabelText("Kısa mesaj"), MESSAGE);
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    );

    expect(await within(dialog).findByText("Talepler kapalı.")).toBeVisible();
    expect(
      queryClient.getQueryState(PEER_REQUEST_WINDOW_QUERY_KEY)?.isInvalidated,
    ).toBe(true);
  });

  it("keeps the times it has when a reload of them fails", async () => {
    vi.mocked(createPeerMentoringRequest).mockRejectedValueOnce(
      new ClientApiError("Talep gönderilemedi.", 500),
    );
    const user = userEvent.setup();
    const { dialog, queryClient } = renderDialogWithClient();
    await user.click(
      await within(dialog).findByRole("button", { name: "17:00 · 30 dk" }),
    );
    await user.type(within(dialog).getByLabelText("Kısa mesaj"), MESSAGE);
    vi.mocked(getPeerMentorSlots).mockRejectedValueOnce(new Error("down"));
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    );

    await waitFor(() =>
      expect(
        queryClient.getQueryState([
          ...PEER_MENTOR_SLOTS_QUERY_KEY,
          MENTOR.mentorId,
        ])?.status,
      ).toBe("error"),
    );
    expect(
      within(dialog).getByRole("button", { name: "17:00 · 30 dk" }),
    ).toBeVisible();
    expect(
      within(dialog).queryByText(
        "Boş saatler yüklenemedi. Biraz sonra yeniden dene.",
      ),
    ).toBeNull();
    expect(
      within(dialog).getByRole("button", { name: "Talebi gönder" }),
    ).toBeEnabled();
  });
});
