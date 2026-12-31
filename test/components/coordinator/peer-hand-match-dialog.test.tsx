import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerHandMatchDialog } from "@/components/coordinator/peer-hand-match-dialog";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import {
  createPeerHandMatch,
  getPeerHandMatchCandidates,
  getPeerHandMatchSlots,
} from "@/lib/client/coordinator-peer-matches";
import {
  handMatchCandidates,
  handMatchMentor,
  handMatchSlot,
} from "@test/fixtures/coordinator-peer-matches";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-peer-matches", () => ({
  getCoordinatorPeerMatches: vi.fn(),
  getPeerHandMatchCandidates: vi.fn(),
  getPeerHandMatchSlots: vi.fn(),
  createPeerHandMatch: vi.fn(),
  endPeerMatch: vi.fn(),
}));

const PROGRAMS = [
  { id: "program-peer", name: "İŞKUR Güz 2026" },
  { id: "program-other", name: "Akran Bahar 2027" },
];

function renderDialog(onClose = vi.fn()) {
  renderWithQueryClient(
    <PeerHandMatchDialog
      programOptions={PROGRAMS}
      initialProgramId="program-peer"
      onClose={onClose}
    />,
  );
  return onClose;
}

describe("PeerHandMatchDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates(),
    );
    vi.mocked(getPeerHandMatchSlots).mockResolvedValue([handMatchSlot()]);
    vi.mocked(createPeerHandMatch).mockResolvedValue({
      requestId: "request-9",
      proposalId: "proposal-9",
      proposedAt: "2026-12-20T09:00:00Z",
    });
  });

  it("pairs a student with a mentor on a category at one of their common free times", async () => {
    const user = userEvent.setup();
    const onClose = renderDialog();
    const dialog = within(
      await screen.findByRole("dialog", { name: "Yeni eşleşme" }),
    );
    expect(
      await dialog.findByText(
        "Boş saatleri görmek için öğrenci ve mentor seç.",
      ),
    ).toBeInTheDocument();

    await user.selectOptions(
      await dialog.findByRole("combobox", { name: "Öğrenci" }),
      "student-1",
    );
    expect(
      dialog.getByRole("option", {
        name: "Ayşe Yıldız · 0 eşleşme · 1 bekleyen talep",
      }),
    ).toBeInTheDocument();
    await user.selectOptions(
      dialog.getByRole("combobox", { name: "Kategori" }),
      PeerTopicCategory.CareerInternship,
    );
    await user.selectOptions(
      dialog.getByRole("combobox", { name: "Akran mentor" }),
      "mentor-1",
    );
    expect(
      dialog.getByRole("option", { name: "Mert Demir · 1/3 mentee" }),
    ).toBeInTheDocument();

    const submit = dialog.getByRole("button", {
      name: "Eşleştir ve saati öner",
    });
    expect(submit).toBeDisabled();
    await user.click(await dialog.findByRole("button", { name: /^12:00/ }));
    expect(
      dialog.getByText("Seçilen saat: 20 Aralık 2026 12:00"),
    ).toBeInTheDocument();
    await user.type(
      dialog.getByRole("textbox", { name: "Not (isteğe bağlı)" }),
      "Staj",
    );
    await user.click(submit);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createPeerHandMatch).toHaveBeenCalledWith({
      programId: "program-peer",
      studentId: "student-1",
      mentorId: "mentor-1",
      category: PeerTopicCategory.CareerInternship,
      slotId: "slot-1",
      note: "Staj",
      override: false,
    });
  });

  it("asks the coordinator to confirm the warnings before a paused mentor", async () => {
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({
        mentors: [handMatchMentor({ acceptingRequests: false })],
      }),
    );
    const user = userEvent.setup();
    renderDialog();
    const dialog = within(await screen.findByRole("dialog"));

    await user.selectOptions(
      await dialog.findByRole("combobox", { name: "Öğrenci" }),
      "student-1",
    );
    await user.selectOptions(
      dialog.getByRole("combobox", { name: "Kategori" }),
      PeerTopicCategory.AcademicDevelopment,
    );
    await user.selectOptions(
      dialog.getByRole("combobox", { name: "Akran mentor" }),
      "mentor-1",
    );
    await user.click(await dialog.findByRole("button", { name: /^12:00/ }));

    expect(
      dialog.getByText("Mentor şu an yeni talep almıyor."),
    ).toBeInTheDocument();
    expect(
      dialog.getByText("Mentor bu kategoriyi listelemiyor."),
    ).toBeInTheDocument();
    const submit = dialog.getByRole("button", {
      name: "Eşleştir ve saati öner",
    });
    expect(submit).toBeDisabled();
    await user.click(
      dialog.getByRole("checkbox", { name: "Uyarılara rağmen eşleştir" }),
    );
    expect(submit).toBeEnabled();
  });

  it("offers no confirmation for a full mentor", async () => {
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({
        mentors: [handMatchMentor({ menteeCapacity: 1, activeMentees: 1 })],
      }),
    );
    const user = userEvent.setup();
    renderDialog();
    const dialog = within(await screen.findByRole("dialog"));

    await user.selectOptions(
      await dialog.findByRole("combobox", { name: "Akran mentor" }),
      "mentor-1",
    );

    expect(dialog.getByText(/Mentorun kontenjanı dolu\./)).toBeInTheDocument();
    expect(dialog.queryByRole("checkbox")).toBeNull();
  });

  it("says when the pair has no common free time and when the program has no one to match", async () => {
    vi.mocked(getPeerHandMatchSlots).mockResolvedValue([]);
    const user = userEvent.setup();
    renderDialog();
    const dialog = within(await screen.findByRole("dialog"));
    await user.selectOptions(
      await dialog.findByRole("combobox", { name: "Öğrenci" }),
      "student-1",
    );
    await user.selectOptions(
      dialog.getByRole("combobox", { name: "Akran mentor" }),
      "mentor-1",
    );
    expect(
      await dialog.findByText(
        "İkisinin de uygun olduğu boş saat yok. Mentor yeni saat ekleyince burada görünür.",
      ),
    ).toBeInTheDocument();

    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({ students: [] }),
    );
    await user.selectOptions(
      dialog.getByRole("combobox", { name: "Program" }),
      "program-other",
    );
    expect(
      await dialog.findByText("Bu programda eşleştirilecek öğrenci yok."),
    ).toBeInTheDocument();
  });

  it("closes with Vazgeç", async () => {
    const user = userEvent.setup();
    const onClose = renderDialog();

    await user.click(await screen.findByRole("button", { name: "Vazgeç" }));

    expect(onClose).toHaveBeenCalled();
  });

  it("speaks English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <PeerHandMatchDialog
          programOptions={PROGRAMS}
          initialProgramId="program-peer"
          onClose={vi.fn()}
        />
      </InLocale>,
    );

    const dialog = within(
      await screen.findByRole("dialog", { name: "New match" }),
    );
    expect(
      await dialog.findByRole("combobox", { name: "Student" }),
    ).toBeInTheDocument();
    expect(
      dialog.getByRole("button", { name: "Match and propose the time" }),
    ).toBeDisabled();
  });
});
