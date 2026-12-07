import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurHoursView } from "@/components/iskur/hours-view";
import type { IskurOnboarding } from "@/interfaces/iskur-onboarding";
import { Weekday } from "@/interfaces/mentor";
import {
  askIskurDayCount,
  changeIskurSchedule,
  getIskurOnboarding,
} from "@/lib/client/iskur-onboarding";
import { ISKUR_ONBOARDING_HREF } from "@/lib/iskur-onboarding";
import { completeForm, onboarding } from "@test/fixtures/iskur-onboarding";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-onboarding", () => ({
  askIskurDayCount: vi.fn(),
  changeIskurSchedule: vi.fn(),
  getIskurOnboarding: vi.fn(),
}));

function placed(): IskurOnboarding {
  const base = onboarding(
    completeForm({ submittedAt: "2026-11-01T10:00:00Z" }),
  );
  return {
    ...base,
    context: { ...base.context, editable: false, placedWeeklyDays: 3 },
  };
}

async function renderPlaced() {
  vi.mocked(getIskurOnboarding).mockResolvedValue(placed());
  renderWithQueryClient(<IskurHoursView />);
  return screen.findByRole("region", {
    name: "Saatlerini takvim günlerine dağıt",
  });
}

describe("IskurHoursView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("moves Thursday's hours to Friday and saves them", async () => {
    vi.mocked(changeIskurSchedule).mockResolvedValue(placed());
    const user = userEvent.setup();
    const schedule = await renderPlaced();
    expect(within(schedule).getByText("4 takvim günü")).toBeInTheDocument();
    const save = within(schedule).getByRole("button", {
      name: "Saatlerimi kaydet",
    });
    expect(save).toBeDisabled();

    await user.click(
      within(schedule).getByRole("button", { name: "Perşembe gününü kaldır" }),
    );
    expect(within(schedule).getByText(/kaydedemezsin/)).toBeInTheDocument();
    expect(save).toBeDisabled();
    await user.click(
      within(schedule).getByRole("button", { name: /^Gün ekle/ }),
    );
    await user.click(
      within(
        within(schedule).getByRole("group", { name: "Eklenecek gün" }),
      ).getByRole("button", { name: "Cuma" }),
    );
    expect(within(schedule).getByText(/✓/)).toBeInTheDocument();
    expect(save).toBeEnabled();

    await user.click(save);
    await waitFor(() => expect(changeIskurSchedule).toHaveBeenCalledTimes(1));
    expect(vi.mocked(changeIskurSchedule).mock.calls[0]?.[0].at(-1)).toEqual({
      day: Weekday.Friday,
      start: "09:00",
      end: "16:30",
    });
    expect(
      await screen.findByText(
        "Saatlerin güncellendi; koordinatörüne bildirildi.",
      ),
    ).toBeInTheDocument();
  });

  it("puts the saved hours back on Vazgeç", async () => {
    const user = userEvent.setup();
    const schedule = await renderPlaced();
    await user.click(
      within(schedule).getByRole("button", { name: "Pazartesi gününü kaldır" }),
    );
    expect(within(schedule).getByText("3 takvim günü")).toBeInTheDocument();
    await user.click(within(schedule).getByRole("button", { name: "Vazgeç" }));
    expect(within(schedule).getByText("4 takvim günü")).toBeInTheDocument();
    expect(
      within(schedule).queryByRole("button", { name: "Vazgeç" }),
    ).not.toBeInTheDocument();
  });

  it("asks the coordinators for another day count", async () => {
    vi.mocked(askIskurDayCount).mockResolvedValue(undefined);
    const user = userEvent.setup();
    await renderPlaced();
    const card = screen.getByRole("region", { name: "Haftalık gün sayısı" });
    const send = within(card).getByRole("button", {
      name: "Koordinatörüme ilet",
    });
    expect(send).toBeDisabled();
    const options = within(card).getByRole("group", {
      name: "İstediğin gün sayısı",
    });
    expect(
      within(options).queryByRole("button", { name: "3 gün eşdeğeri" }),
    ).not.toBeInTheDocument();
    await user.click(
      within(options).getByRole("button", { name: "2 gün eşdeğeri" }),
    );
    await user.click(send);
    await waitFor(() => expect(askIskurDayCount).toHaveBeenCalledWith(2));
    expect(
      await screen.findByText("Talebin koordinatörüne iletildi."),
    ).toBeInTheDocument();
  });

  it("sends an intern who is not placed yet to the placement form", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding());
    renderWithQueryClient(<IskurHoursView />);
    expect(
      await screen.findByRole("link", { name: "Formumu aç" }),
    ).toHaveAttribute("href", ISKUR_ONBOARDING_HREF);
    expect(
      screen.queryByRole("button", { name: "Saatlerimi kaydet" }),
    ).not.toBeInTheDocument();
  });

  it("asks an intern placed before sending the form to send it first", async () => {
    const base = onboarding();
    vi.mocked(getIskurOnboarding).mockResolvedValue({
      ...base,
      context: { ...base.context, editable: true, placedWeeklyDays: 3 },
    });
    renderWithQueryClient(<IskurHoursView />);
    expect(
      await screen.findByText(/Önce yerleştirme formunu gönder/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Formumu aç" })).toHaveAttribute(
      "href",
      ISKUR_ONBOARDING_HREF,
    );
  });

  it("says one day equivalent in English", async () => {
    const one = placed();
    vi.mocked(getIskurOnboarding).mockResolvedValue({
      ...one,
      context: { ...one.context, placedWeeklyDays: 1 },
    });
    renderWithQueryClient(
      <InLocale locale="en">
        <IskurHoursView />
      </InLocale>,
    );
    expect(
      await screen.findByText("You work 1 day equivalent a week now."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Your weekly duty time is 1 day equivalent \(/),
    ).toBeInTheDocument();
  });

  it("offers a retry when the hours do not load", async () => {
    vi.mocked(getIskurOnboarding)
      .mockRejectedValueOnce(new Error("Sunucuya ulaşılamadı"))
      .mockResolvedValue(placed());
    const user = userEvent.setup();
    renderWithQueryClient(<IskurHoursView />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sunucuya ulaşılamadı",
    );
    await user.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(
      await screen.findByRole("region", {
        name: "Saatlerini takvim günlerine dağıt",
      }),
    ).toBeInTheDocument();
  });
});
