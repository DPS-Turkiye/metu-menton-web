import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurWeeksHomeBox } from "@/components/coordinator/iskur-weeks-home-box";
import { getIskurWeekSummary } from "@/lib/client/iskur-weeks";
import { createIskurWeekSummary } from "@test/fixtures/iskur-weeks";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurWeekSummary: vi.fn(),
}));

describe("IskurWeeksHomeBox", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("counts last week's unsent logs and the long waits, with links to the table and the queue", async () => {
    vi.mocked(getIskurWeekSummary).mockResolvedValue([
      createIskurWeekSummary(),
    ]);
    renderWithQueryClient(<IskurWeeksHomeBox programId="p1" enabled />);
    expect(
      await screen.findByRole("heading", { name: "İŞKUR haftalık kayıtları" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Geçen hafta 2 kayıt gönderilmedi · 1 kayıt 3 gün veya daha uzun süredir bekliyor",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("İŞKUR Güz 2026")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tabloyu aç" })).toHaveAttribute(
      "href",
      "/coordinator/programs/p1/iskur#haftalik-kayitlar",
    );
    expect(
      screen.getByRole("link", { name: "Koordinatörün inceleyeceği haftalar" }),
    ).toHaveAttribute("href", "/coordinator/programs/p1/iskur/weeks");
  });

  it("names each program when there are several", async () => {
    vi.mocked(getIskurWeekSummary).mockResolvedValue([
      createIskurWeekSummary(),
      createIskurWeekSummary({ programId: "p2", programName: "İŞKUR Bahar" }),
    ]);
    renderWithQueryClient(<IskurWeeksHomeBox programId={null} enabled />);
    expect(await screen.findByText("İŞKUR Bahar")).toBeInTheDocument();
    expect(screen.getByText("İŞKUR Güz 2026")).toBeInTheDocument();
  });

  it("shows nothing when there is nothing to count or İŞKUR does not run", async () => {
    vi.mocked(getIskurWeekSummary).mockResolvedValue([]);
    const { unmount } = renderWithQueryClient(
      <IskurWeeksHomeBox programId="p1" enabled />,
    );
    await waitFor(() => expect(getIskurWeekSummary).toHaveBeenCalled());
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    unmount();

    vi.clearAllMocks();
    renderWithQueryClient(<IskurWeeksHomeBox programId="p1" enabled={false} />);
    expect(getIskurWeekSummary).not.toHaveBeenCalled();
  });
});
