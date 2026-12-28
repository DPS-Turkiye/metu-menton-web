import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurWeekTrackingCard } from "@/components/coordinator/iskur-week-tracking-card";
import { IskurWeekTrackingState } from "@/interfaces/iskur-weeks";
import { getIskurWeekTracking } from "@/lib/client/iskur-weeks";
import {
  createIskurWeekTracking,
  createTrackedWeek,
  createTrackingRow,
  LEADER_KAAN,
  TEAM_DIGITAL,
} from "@test/fixtures/iskur-weeks";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurWeekTracking: vi.fn(),
}));

/** The interns in the table, by the start of each row's first cell (the filters' options repeat the leaders' names). */
const interns = () =>
  screen
    .queryAllByRole("row")
    .map((row) => row.querySelector("th[scope=row]")?.textContent ?? null)
    .filter((text) => text !== null);

const rowOf = (name: string) => {
  const row = screen
    .getAllByRole("row")
    .find((tr) =>
      tr.querySelector("th[scope=row]")?.textContent.startsWith(name),
    );
  if (!row) throw new Error(`no row for ${name}`);
  return within(row);
};

describe("IskurWeekTrackingCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows each intern's two weeks, on whom they wait, and a way to open each sent one", async () => {
    vi.mocked(getIskurWeekTracking).mockResolvedValue(
      createIskurWeekTracking(),
    );
    renderWithQueryClient(<IskurWeekTrackingCard programId="p1" />);
    expect(screen.getByRole("status")).toHaveTextContent("Yükleniyor…");
    expect(await screen.findByText("Ayşe Yıldız")).toBeInTheDocument();
    expect(document.getElementById("haftalik-kayitlar")).not.toBeNull();
    expect(
      screen.getByRole("link", {
        name: "Koordinatörün inceleyeceği haftalar →",
      }),
    ).toHaveAttribute("href", "/coordinator/programs/p1/iskur/weeks");

    const ayse = rowOf("Ayşe Yıldız");
    expect(ayse.getByText("Kaan Yurt")).toBeInTheDocument();
    expect(ayse.getByText("6 gündür bekliyor")).toBeInTheDocument();
    expect(
      ayse.getByRole("link", { name: /^Ayşe Yıldız · .* haftasını aç$/ }),
    ).toHaveAttribute(
      "href",
      "/coordinator/programs/p1/iskur/weeks/week-ayse-last",
    );

    const mert = rowOf("Mert Demir");
    expect(mert.getByText("Onaylandı")).toBeInTheDocument();
    expect(mert.getByText("Karar veren: Zeynep Kaya")).toBeInTheDocument();
    expect(mert.getByText("Gönderilmedi")).toBeInTheDocument();

    const zeynep = rowOf("Zeynep Kaya");
    expect(zeynep.getByText("Lider")).toBeInTheDocument();
    expect(zeynep.getByText("Koordinatör")).toBeInTheDocument();
    expect(zeynep.getByText("1 gündür bekliyor")).toBeInTheDocument();

    expect(
      rowOf("Deniz Arslan").getByText("Dijital Dönüşüm"),
    ).toBeInTheDocument();
  });

  it("scrolls to the table when the home box linked to it", async () => {
    const scrolled = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrolled;
    window.history.replaceState(null, "", "#haftalik-kayitlar");
    vi.mocked(getIskurWeekTracking).mockResolvedValue(
      createIskurWeekTracking(),
    );
    renderWithQueryClient(<IskurWeekTrackingCard programId="p1" />);
    await screen.findByText("Ayşe Yıldız");
    expect(scrolled).toHaveBeenCalledTimes(1);
    Element.prototype.scrollIntoView = original;
    window.history.replaceState(null, "", "#");
  });

  it("narrows the table with the filters and clears them", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurWeekTracking).mockResolvedValue(
      createIskurWeekTracking(),
    );
    renderWithQueryClient(<IskurWeekTrackingCard programId="p1" />);
    await screen.findByText("Ayşe Yıldız");

    await user.selectOptions(screen.getByLabelText("Ekip"), TEAM_DIGITAL);
    expect(interns()).toEqual(["Deniz ArslanDijital Dönüşüm"]);

    await user.selectOptions(
      screen.getByLabelText("Lider"),
      LEADER_KAAN.userId,
    );
    expect(
      screen.getByText("Bu filtrelere uyan öğrenci yok."),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Filtreleri temizle" }),
    );
    expect(interns()).toHaveLength(4);

    await user.click(screen.getByLabelText("Yalnızca sorunlular"));
    expect(interns()).toEqual([
      "Ayşe YıldızMedya ve Kreatif Üretim",
      "Deniz ArslanDijital Dönüşüm",
    ]);
  });

  it("marks an objection and lists older weeks still waiting", async () => {
    vi.mocked(getIskurWeekTracking).mockResolvedValue(
      createIskurWeekTracking({
        rows: [
          createTrackingRow({
            lastWeek: createTrackedWeek({
              state: IskurWeekTrackingState.Rejected,
              weekId: "week-mert-last",
              objected: true,
            }),
          }),
        ],
        olderWaiting: [
          {
            weekId: "week-old",
            userId: "member-2",
            fullName: "Ayşe Yıldız",
            weekStart: "2026-11-09",
            submittedAt: "2026-11-14T10:00:00Z",
            waitingDays: 12,
            reviewerKind: createTrackingRow().reviewerKind,
            reviewers: [LEADER_KAAN],
          },
        ],
      }),
    );
    renderWithQueryClient(<IskurWeekTrackingCard programId="p1" />);
    expect(await screen.findByText("İtiraz var")).toBeInTheDocument();
    expect(screen.getByText("Reddedildi")).toBeInTheDocument();
    expect(
      screen.getByText("Daha eski, hâlâ bekleyen haftalar"),
    ).toBeInTheDocument();
    const older = screen.getByText("Ayşe Yıldız").closest("li");
    if (!older) throw new Error("no older line");
    expect(within(older).getByText(/12 gündür bekliyor/)).toBeInTheDocument();
    expect(
      within(older).getByRole("link", {
        name: /^Ayşe Yıldız · .* haftasını aç$/,
      }),
    ).toHaveAttribute("href", "/coordinator/programs/p1/iskur/weeks/week-old");
  });

  it("counts the sent and missed days where the program sends days", async () => {
    vi.mocked(getIskurWeekTracking).mockResolvedValue(
      createIskurWeekTracking({
        rows: [
          createTrackingRow({
            thisWeek: createTrackedWeek({
              days: { sent: 2, waiting: 1, approved: 1, missed: 1 },
            }),
          }),
        ],
      }),
    );
    renderWithQueryClient(<IskurWeekTrackingCard programId="p1" />);
    expect(
      await screen.findByText(
        "2 gün gönderildi · 1 gün onay bekliyor · 1 gün onaylandı · 1 gün gönderilmedi",
      ),
    ).toBeInTheDocument();
  });

  it("says when no intern is placed yet, or the table cannot be read", async () => {
    vi.mocked(getIskurWeekTracking).mockResolvedValueOnce(
      createIskurWeekTracking({ rows: [] }),
    );
    const { unmount } = renderWithQueryClient(
      <IskurWeekTrackingCard programId="p1" />,
    );
    expect(
      await screen.findByText("Henüz yerleştirilmiş öğrenci yok."),
    ).toBeInTheDocument();
    unmount();

    vi.mocked(getIskurWeekTracking).mockRejectedValueOnce(new Error("down"));
    renderWithQueryClient(<IskurWeekTrackingCard programId="p1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Haftalık kayıtlar yüklenemedi.",
    );
  });
});
