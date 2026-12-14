import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerSessionProposals } from "@/components/student/peer-session-proposals";
import {
  acceptMeetingProposal,
  declineMeetingProposal,
  getMyMeetingProposals,
} from "@/lib/client/meeting-proposals";
import {
  getPeerProposalSlots,
  suggestPeerSessionTime,
} from "@/lib/client/peer-mentoring";
import { meetingProposal } from "@test/fixtures/meeting-proposals";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meeting-proposals", () => ({
  acceptMeetingProposal: vi.fn(),
  declineMeetingProposal: vi.fn(),
  getMyMeetingProposals: vi.fn(),
}));
vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerProposalSlots: vi.fn(),
  suggestPeerSessionTime: vi.fn(),
}));

const peer = meetingProposal({
  id: "peer-proposal",
  mentorshipId: null,
  mentorshipRequestId: "request-1",
  mentorName: "Mert Demir",
  organizationName: "Lumen",
  menteeName: "Ayşe Yıldız",
  proposedByName: "Elif Koordinatör",
  agenda: null,
  mentorAcceptedAt: "2026-09-27T10:00:00Z",
});
// Thu 12 Nov 2026, 11:00 in Turkey.
const SLOT = {
  id: "slot-1",
  startsAt: "2026-11-12T08:00:00.000Z",
  durationMinutes: 30,
  booked: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getMyMeetingProposals).mockResolvedValue([meetingProposal(), peer]);
  vi.mocked(acceptMeetingProposal).mockResolvedValue(peer);
  vi.mocked(declineMeetingProposal).mockResolvedValue(peer);
  vi.mocked(getPeerProposalSlots).mockResolvedValue([SLOT]);
  vi.mocked(suggestPeerSessionTime).mockResolvedValue(undefined);
});

async function proposalCard() {
  const section = await screen.findByRole("region", {
    name: "Görüşme saati önerileri",
  });
  const items = within(section).getAllByRole("listitem");
  expect(items).toHaveLength(1);
  return within(items[0]!);
}

describe("PeerSessionProposals", () => {
  it("shows nothing while no peer time waits, even with a coordinator's proposal", async () => {
    vi.mocked(getMyMeetingProposals).mockResolvedValue([meetingProposal()]);
    renderWithQueryClient(<PeerSessionProposals />);

    await waitFor(() => expect(getMyMeetingProposals).toHaveBeenCalled());
    await act(async () => {});
    expect(
      screen.queryByRole("region", { name: "Görüşme saati önerileri" }),
    ).toBeNull();
  });

  it("names both students and who has answered, and accepts", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerSessionProposals />);

    const card = await proposalCard();
    expect(card.getByText("Mert Demir ↔ Ayşe Yıldız")).toBeVisible();
    expect(
      card.getByText(
        "Öneren: Elif Koordinatör · Mentor: Onayladı · Mentee: Yanıt bekleniyor",
      ),
    ).toBeVisible();

    await user.click(card.getByRole("button", { name: "Onayla" }));
    await waitFor(() =>
      expect(acceptMeetingProposal).toHaveBeenCalledWith(
        "peer-proposal",
        expect.anything(),
      ),
    );
  });

  it("declines with an optional reason, and can step back", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerSessionProposals />);
    const card = await proposalCard();

    await user.click(card.getByRole("button", { name: "Uygun değilim" }));
    await user.click(card.getByRole("button", { name: "Vazgeç" }));
    expect(card.getByRole("button", { name: "Onayla" })).toBeVisible();

    await user.click(card.getByRole("button", { name: "Uygun değilim" }));
    await user.type(
      card.getByRole("textbox", {
        name: "Neden uygun değilsin? (isteğe bağlı)",
      }),
      "Sınavım var",
    );
    await user.click(card.getByRole("button", { name: "Gönder" }));

    await waitFor(() =>
      expect(declineMeetingProposal).toHaveBeenCalledWith(
        "peer-proposal",
        "Sınavım var",
      ),
    );
  });

  it("suggests another of the mentor's free times, even once the student's own side has answered", async () => {
    vi.mocked(getMyMeetingProposals).mockResolvedValue([
      { ...peer, canRespond: false },
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(<PeerSessionProposals />);
    const card = await proposalCard();
    expect(card.queryByRole("button", { name: "Onayla" })).toBeNull();

    await user.click(card.getByRole("button", { name: "Başka saat öner" }));
    const dialog = within(
      await screen.findByRole("dialog", { name: "Başka saat öner" }),
    );
    await user.click(await dialog.findByRole("button", { name: /^11:00/ }));

    await waitFor(() =>
      expect(suggestPeerSessionTime).toHaveBeenCalledWith(
        "request-1",
        "slot-1",
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(getPeerProposalSlots).toHaveBeenCalledWith("request-1");
  });

  it("says so when the mentor has no free time left, and closes", async () => {
    vi.mocked(getPeerProposalSlots).mockResolvedValue([]);
    const user = userEvent.setup();
    renderWithQueryClient(<PeerSessionProposals />);
    const card = await proposalCard();

    await user.click(card.getByRole("button", { name: "Başka saat öner" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(
      await dialog.findByText("Şu an seçilebilecek boş saat yok."),
    ).toBeVisible();
    await user.click(dialog.getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
