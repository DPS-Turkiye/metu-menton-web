import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoordinatorWarningsBox } from "@/components/coordinator/coordinator-warnings-box";
import { CoordinatorWarningKind } from "@/interfaces/coordinator-warning";
import {
  getCoordinatorWarnings,
  handleCoordinatorWarning,
} from "@/lib/client/coordinator-warnings";
import { createCoordinatorWarning } from "@test/fixtures/coordinator-warnings";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-warnings", () => ({
  getCoordinatorWarnings: vi.fn(),
  handleCoordinatorWarning: vi.fn(),
}));

const warnings = [
  createCoordinatorWarning(),
  createCoordinatorWarning({
    kind: CoordinatorWarningKind.NoShow,
    subjectKey: "student-2",
    person: { id: "student-2", fullName: "Ayşe Yıldız" },
    threshold: 14,
    days: 3,
    count: 2,
    relatedName: "Mert Demir",
  }),
  createCoordinatorWarning({
    kind: CoordinatorWarningKind.IskurHoursBehind,
    subjectKey: "student-3/2026-12-14",
    person: { id: "student-3", fullName: "Kerem Ak" },
    threshold: 80,
    weekStart: "2026-12-14",
    loggedMinutes: 330,
    targetMinutes: 660,
  }),
  createCoordinatorWarning({
    kind: CoordinatorWarningKind.UnansweredMessage,
    subjectKey: "channel-1/leader-1",
    person: { id: "leader-1", fullName: "Kaan Yurt" },
    threshold: 3,
    days: 4,
    count: 2,
    relatedName: "Ayşe Yıldız",
    teamName: "Medya",
  }),
];

describe("CoordinatorWarningsBox", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("says so when the warnings cannot be read instead of looking empty", async () => {
    vi.mocked(getCoordinatorWarnings).mockRejectedValue(
      new Error("Uyarılar okunamadı."),
    );
    renderWithQueryClient(<CoordinatorWarningsBox programId="p1" enabled />);

    expect(await screen.findByText("Uyarılar okunamadı.")).toBeInTheDocument();
  });

  it("lists each kind with what happened and the way to write to the person", async () => {
    vi.mocked(getCoordinatorWarnings).mockResolvedValue(warnings);
    renderWithQueryClient(<CoordinatorWarningsBox programId="p1" enabled />);

    expect(
      await screen.findByRole("heading", { name: "Yardıma ihtiyacı olanlar" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Hareketsiz öğrenciler")).toBeInTheDocument();
    expect(
      screen.getByText("16 gündür giriş ya da hareket yok"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Son 14 günde 2 görüşmeye gelmedi · en son 3 gün önce, mentor: Mert Demir",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Geçen hafta 5,5 / 11 saat ekip çalışması (hedef: en az %80)",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Medya: Ayşe Yıldız adlı üyenin 2 mesajı 4 gündür yanıt bekliyor",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/İŞKUR Güz 2026/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /^Mesaj gönder: Kaan Yurt, Medya: .*Ayşe Yıldız/,
      }),
    ).toHaveAttribute(
      "href",
      "/coordinator/messages?program=p1&student=leader-1",
    );
  });

  it("marks a line as handled", async () => {
    vi.mocked(getCoordinatorWarnings).mockResolvedValue(warnings);
    vi.mocked(handleCoordinatorWarning).mockResolvedValue(null);
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorWarningsBox programId="p1" enabled />);

    const line = (await screen.findByText("Kerem Ak")).closest("li");
    if (!line) throw new Error("no line");
    await user.click(
      within(line).getByRole("button", { name: /^Ele alındı: Kerem Ak, / }),
    );

    await waitFor(() =>
      expect(handleCoordinatorWarning).toHaveBeenCalledWith({
        programId: "p1",
        kind: CoordinatorWarningKind.IskurHoursBehind,
        subjectKey: "student-3/2026-12-14",
      }),
    );
  });

  it("names the program on each line when there are several, and shows nothing without warnings", async () => {
    vi.mocked(getCoordinatorWarnings).mockResolvedValue([
      createCoordinatorWarning(),
      createCoordinatorWarning({ programId: "p2", programName: "İŞKUR Bahar" }),
    ]);
    const { unmount } = renderWithQueryClient(
      <CoordinatorWarningsBox programId={null} enabled />,
    );
    expect(await screen.findByText(/İŞKUR Bahar · /)).toBeInTheDocument();
    unmount();

    vi.mocked(getCoordinatorWarnings).mockResolvedValue([]);
    renderWithQueryClient(<CoordinatorWarningsBox programId="p1" enabled />);
    await waitFor(() =>
      expect(getCoordinatorWarnings).toHaveBeenCalledTimes(2),
    );
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});
