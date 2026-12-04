import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerMentorRequestDialog } from "@/components/student/peer-mentor-request-dialog";
import type { MentorAvailabilitySlot } from "@/interfaces/mentor";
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
  renderWithQueryClient(
    <PeerMentorRequestDialog mentor={MENTOR} onClose={vi.fn()} />,
  );
  return screen.getByRole("dialog", { name: "Mentorluk talebi gönder" });
}

/** One free 30-minute time at 10:00 (Turkey time) on each of `count` days from 2 Nov 2099. */
function slotsOnDays(count: number): MentorAvailabilitySlot[] {
  return Array.from({ length: count }, (_, day) => ({
    id: `day-${day}`,
    startsAt: `2099-11-${String(day + 2).padStart(2, "0")}T07:00:00Z`,
    durationMinutes: 30,
    booked: false,
  }));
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
      }),
    );
    const sent = await screen.findByRole("dialog", {
      name: "Talebin iletildi",
    });
    expect(within(sent).getByText("İlk görüşme")).toBeVisible();
    expect(within(sent).getByText("Cum 20 Kas · 16:00")).toBeVisible();
    expect(
      within(sent).getByRole("region", { name: "Sonra ne olur?" }),
    ).toHaveTextContent("Kabul ederse seçtiğin saat Randevularım'a eklenir.");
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

  it("shows six days at first and the rest under Diğer günler", async () => {
    vi.mocked(getPeerMentorSlots).mockResolvedValueOnce(slotsOnDays(8));
    const user = userEvent.setup();
    const dialog = renderDialog();

    const days = await within(dialog).findByRole("group", { name: "Gün seç" });
    // Six days and the "Diğer günler" button.
    expect(within(days).getAllByRole("button")).toHaveLength(7);
    await user.click(
      within(days).getByRole("button", { name: "Diğer günler (2)" }),
    );
    expect(within(days).getAllByRole("button")).toHaveLength(8);
    expect(
      within(days).queryByRole("button", { name: /^Diğer günler/ }),
    ).toBeNull();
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
});
