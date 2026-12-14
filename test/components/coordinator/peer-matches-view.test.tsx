import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoordinatorPeerMatchesView } from "@/components/coordinator/peer-matches-view";
import { ProgramType } from "@/interfaces/program";
import { PeerSessionState } from "@/interfaces/program-report";
import {
  endPeerMatch,
  getCoordinatorPeerMatches,
  getPeerHandMatchCandidates,
} from "@/lib/client/coordinator-peer-matches";
import { getCoordinatorPrograms } from "@/lib/client/coordinator-programs";
import {
  coordinatorPeerMatch,
  handMatchCandidates,
  peerMatchSession,
} from "@test/fixtures/coordinator-peer-matches";
import { coordinatorProgram } from "@test/fixtures/coordinator-programs";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-peer-matches", () => ({
  getCoordinatorPeerMatches: vi.fn(),
  getPeerHandMatchCandidates: vi.fn(),
  getPeerHandMatchSlots: vi.fn(),
  createPeerHandMatch: vi.fn(),
  endPeerMatch: vi.fn(),
}));

vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorPrograms: vi.fn(),
}));

const planned = coordinatorPeerMatch();
const unscheduled = coordinatorPeerMatch({
  requestId: "request-2",
  mentee: { id: "mentee-2", name: "Can Kaya" },
  sessions: [],
});
const handMade = coordinatorPeerMatch({
  requestId: "request-5",
  mentee: { id: "mentee-5", name: "Selin Ak" },
  sessions: [],
  matchedByCoordinator: true,
  proposedAt: "2026-12-20T09:00:00Z",
});
const held = coordinatorPeerMatch({
  requestId: "request-3",
  mentee: { id: "mentee-3", name: "Deniz Ak" },
  sessions: [
    peerMatchSession({
      meetingId: "held",
      scheduledAt: "2026-12-02T07:30:00Z",
      durationMinutes: 30,
      state: PeerSessionState.Held,
    }),
  ],
});
const ended = coordinatorPeerMatch({
  requestId: "request-4",
  mentee: { id: "mentee-4", name: "Elif Su" },
  ended: true,
  endedAt: "2026-12-10T09:00:00Z",
  sessions: [
    peerMatchSession({
      meetingId: "cancelled",
      state: PeerSessionState.Cancelled,
    }),
  ],
});

describe("CoordinatorPeerMatchesView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCoordinatorPrograms).mockResolvedValue([
      coordinatorProgram({
        id: "program-peer",
        name: "İŞKUR Güz 2026",
        type: ProgramType.PeerMentoring,
      }),
    ]);
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue([
      planned,
      unscheduled,
      held,
      ended,
    ]);
  });

  it("shows each pair with its next or last session in Istanbul time, or none yet", async () => {
    renderWithQueryClient(<CoordinatorPeerMatchesView />);

    const plannedRow = (
      await screen.findByText("Mert Demir ↔ Ayşe Yıldız")
    ).closest("li");
    expect(plannedRow).not.toBeNull();
    const plannedCells = within(plannedRow ?? document.body);
    expect(
      plannedCells.getByText("Sıradaki: 16 Aralık 2026 14:00"),
    ).toBeInTheDocument();
    expect(plannedCells.getByText("Planlı")).toBeInTheDocument();
    expect(plannedCells.getByText("Kariyer ve Staj")).toBeInTheDocument();
    expect(plannedCells.getByText("İŞKUR Güz 2026")).toBeInTheDocument();

    const unscheduledRow = within(
      screen.getByText("Mert Demir ↔ Can Kaya").closest("li") ?? document.body,
    );
    expect(unscheduledRow.getByText("Henüz görüşme yok")).toBeInTheDocument();

    const heldRow = within(
      screen.getByText("Mert Demir ↔ Deniz Ak").closest("li") ?? document.body,
    );
    expect(heldRow.getByText("Son: 2 Aralık 2026 10:30")).toBeInTheDocument();
    expect(heldRow.getByText("Yapıldı")).toBeInTheDocument();

    const endedRow = within(
      screen.getByText("Mert Demir ↔ Elif Su").closest("li") ?? document.body,
    );
    expect(endedRow.getByText("Sona erdi")).toBeInTheDocument();
    expect(endedRow.getByText("İptal edildi")).toBeInTheDocument();
  });

  it("hides the ended matches with the ongoing filter", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorPeerMatchesView />);
    await screen.findByText("Mert Demir ↔ Elif Su");

    await user.click(screen.getByRole("button", { name: "Süren 3" }));

    expect(screen.queryByText("Mert Demir ↔ Elif Su")).not.toBeInTheDocument();
    expect(screen.getByText("Mert Demir ↔ Ayşe Yıldız")).toBeInTheDocument();
  });

  it("asks for the program picked", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorPeerMatchesView />);
    await screen.findByText("Mert Demir ↔ Ayşe Yıldız");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Program:" }),
      "program-peer",
    );

    expect(getCoordinatorPeerMatches).toHaveBeenLastCalledWith("program-peer");
  });

  it("opens a match with every session and closes it", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorPeerMatchesView />);

    const review = await screen.findByRole("button", {
      name: "Mert Demir ↔ Deniz Ak incele",
    });
    await user.click(review);

    const drawer = within(
      screen.getByRole("dialog", { name: "Akran eşleşmesi detayı" }),
    );
    expect(drawer.getByText("2 Aralık 2026 10:30")).toBeInTheDocument();
    expect(drawer.getByText("30 dk")).toBeInTheDocument();
    expect(drawer.getByText("Yapıldı")).toBeInTheDocument();
    expect(drawer.getByText("Çevrim içi")).toBeInTheDocument();

    expect(drawer.getByRole("button", { name: "Kapat" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(review).toHaveFocus();
  });

  it("says when a match has no session yet, and when it ended", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorPeerMatchesView />);

    await user.click(
      await screen.findByRole("button", {
        name: "Mert Demir ↔ Can Kaya incele",
      }),
    );
    expect(
      screen.getByText("Bu eşleşmede henüz görüşme planlanmadı."),
    ).toBeInTheDocument();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Kapat" }),
    );

    await user.click(
      screen.getByRole("button", { name: "Mert Demir ↔ Elif Su incele" }),
    );
    expect(
      screen.getByText("10 Ara 2026 tarihinde sona erdi"),
    ).toBeInTheDocument();
  });

  it("shows the empty note when there are no matches", async () => {
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue([]);
    renderWithQueryClient(<CoordinatorPeerMatchesView />);

    expect(
      await screen.findByText("Bu filtrelere uyan akran eşleşmesi yok."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tümü 0" })).toBeInTheDocument();
  });

  it("speaks English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <CoordinatorPeerMatchesView />
      </InLocale>,
    );

    const row = within(
      (await screen.findByText("Mert Demir ↔ Can Kaya")).closest("li") ??
        document.body,
    );
    expect(row.getByText("No session yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ended 1" })).toBeInTheDocument();
  });

  it("marks a hand-made match and shows the time still waiting for both students", async () => {
    const user = userEvent.setup();
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue([handMade]);
    renderWithQueryClient(<CoordinatorPeerMatchesView />);

    const row = within(
      (await screen.findByText("Mert Demir ↔ Selin Ak")).closest("li") ??
        document.body,
    );
    expect(row.getByText("Koordinatör eşleştirdi")).toBeInTheDocument();
    expect(
      row.getByText("Saat onayı bekleniyor: 20 Aralık 2026 12:00"),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Mert Demir ↔ Selin Ak incele" }),
    );
    const drawer = within(screen.getByRole("dialog"));
    expect(drawer.getByText("Koordinatör")).toBeInTheDocument();
    expect(
      drawer.getByText(
        "20 Aralık 2026 12:00 · iki öğrencinin onayı bekleniyor",
      ),
    ).toBeInTheDocument();
  });

  it("opens Yeni eşleşme on the program picked", async () => {
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates(),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorPeerMatchesView />);

    await user.click(
      await screen.findByRole("button", { name: "Yeni eşleşme" }),
    );

    const dialog = within(screen.getByRole("dialog", { name: "Yeni eşleşme" }));
    expect(dialog.getByRole("combobox", { name: "Program" })).toHaveValue(
      "program-peer",
    );
    await waitFor(() =>
      expect(getPeerHandMatchCandidates).toHaveBeenCalledWith("program-peer"),
    );
    await user.click(dialog.getByRole("button", { name: "Vazgeç" }));
    expect(
      screen.queryByRole("dialog", { name: "Yeni eşleşme" }),
    ).not.toBeInTheDocument();
  });

  it("offers no Yeni eşleşme without a program whose peer mentoring the caller runs", async () => {
    vi.mocked(getCoordinatorPrograms).mockResolvedValue([]);
    renderWithQueryClient(<CoordinatorPeerMatchesView />);
    await screen.findByText("Mert Demir ↔ Ayşe Yıldız");

    expect(
      screen.queryByRole("button", { name: "Yeni eşleşme" }),
    ).not.toBeInTheDocument();
  });

  it("ends an ongoing match from its drawer after a confirmation, and never an ended one", async () => {
    vi.mocked(endPeerMatch).mockResolvedValue();
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorPeerMatchesView />);

    await user.click(
      await screen.findByRole("button", {
        name: "Mert Demir ↔ Ayşe Yıldız incele",
      }),
    );
    const drawer = within(screen.getByRole("dialog"));
    await user.click(
      drawer.getByRole("button", { name: "Eşleşmeyi sonlandır" }),
    );
    const reason = drawer.getByRole("textbox", {
      name: "Sebep (isteğe bağlı)",
    });
    expect(reason).toHaveFocus();
    // Escape first leaves the confirmation, not the drawer.
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      drawer.getByRole("button", { name: "Eşleşmeyi sonlandır" }),
    ).toHaveFocus();

    await user.click(
      drawer.getByRole("button", { name: "Eşleşmeyi sonlandır" }),
    );
    await user.type(
      drawer.getByRole("textbox", { name: "Sebep (isteğe bağlı)" }),
      "Yanlış eşleşme",
    );
    await user.click(drawer.getByRole("button", { name: "Sonlandır" }));

    await waitFor(() =>
      expect(endPeerMatch).toHaveBeenCalledWith("request-1", "Yanlış eşleşme"),
    );
    expect(
      await screen.findByText("Eşleşme sonlandırıldı."),
    ).toBeInTheDocument();

    await user.click(drawer.getByRole("button", { name: "Kapat" }));
    await user.click(
      screen.getByRole("button", { name: "Mert Demir ↔ Elif Su incele" }),
    );
    expect(
      within(screen.getByRole("dialog")).queryByRole("button", {
        name: "Eşleşmeyi sonlandır",
      }),
    ).not.toBeInTheDocument();
  });
});
