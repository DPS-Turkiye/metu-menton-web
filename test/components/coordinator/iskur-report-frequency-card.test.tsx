import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurReportFrequencyCard } from "@/components/coordinator/iskur-report-frequency-card";
import {
  IskurReportFrequency,
  type IskurReportFrequencySetting,
} from "@/interfaces/iskur-weeks";
import {
  getIskurReportFrequency,
  setIskurReportFrequency,
} from "@/lib/client/iskur-weeks";
import { useToastStore } from "@/stores/toast-store";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurReportFrequency: vi.fn(),
  setIskurReportFrequency: vi.fn(),
}));

const weekly: IskurReportFrequencySetting = {
  current: IskurReportFrequency.Weekly,
  upcoming: null,
  changesFrom: "2026-11-23",
};
const dailyNext: IskurReportFrequencySetting = {
  ...weekly,
  upcoming: { frequency: IskurReportFrequency.Daily, from: "2026-11-23" },
};

describe("IskurReportFrequencyCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("saves a new choice and says when it starts", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurReportFrequency).mockResolvedValue(weekly);
    vi.mocked(setIskurReportFrequency).mockResolvedValue(dailyNext);
    renderWithQueryClient(<IskurReportFrequencyCard programId="p1" />);
    expect(
      await screen.findByRole("radio", { name: "Haftalık" }),
    ).toBeChecked();
    const save = screen.getByRole("button", { name: "Kaydet" });
    expect(save).toBeDisabled();
    expect(
      screen.getByText(
        "Değişiklik Pzt · 23 Kasım gününden itibaren geçerli olur.",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Günlük" }));
    await user.click(save);
    expect(
      await screen.findByText(
        "Şu an: Haftalık. Pzt · 23 Kasım gününden itibaren: Günlük.",
      ),
    ).toBeInTheDocument();
    expect(setIskurReportFrequency).toHaveBeenCalledWith(
      "p1",
      IskurReportFrequency.Daily,
    );
    expect(save).toBeDisabled();
  });

  it("drops a waiting change when the current option is saved again", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurReportFrequency).mockResolvedValue(dailyNext);
    vi.mocked(setIskurReportFrequency).mockResolvedValue(weekly);
    renderWithQueryClient(<IskurReportFrequencyCard programId="p1" />);
    expect(await screen.findByRole("radio", { name: "Günlük" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Haftalık" }));
    await user.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(await screen.findByText("Şu an: Haftalık.")).toBeInTheDocument();
    expect(setIskurReportFrequency).toHaveBeenCalledWith(
      "p1",
      IskurReportFrequency.Weekly,
    );
  });

  it("keeps the choice when saving fails, and says so", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurReportFrequency).mockResolvedValue(weekly);
    vi.mocked(setIskurReportFrequency).mockRejectedValue(new Error("olmadı"));
    renderWithQueryClient(<IskurReportFrequencyCard programId="p1" />);
    await user.click(
      await screen.findByRole("radio", { name: "Günlük ve haftalık" }),
    );
    const save = screen.getByRole("button", { name: "Kaydet" });
    await user.click(save);
    await vi.waitFor(() =>
      expect(useToastStore.getState().toasts.at(-1)?.message).toBe("olmadı"),
    );
    expect(
      screen.getByRole("radio", { name: "Günlük ve haftalık" }),
    ).toBeChecked();
    expect(save).toBeEnabled();
  });

  it("says when the setting cannot be loaded", async () => {
    vi.mocked(getIskurReportFrequency).mockRejectedValue(new Error("x"));
    renderWithQueryClient(<IskurReportFrequencyCard programId="p1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Gönderme sıklığı yüklenemedi.",
    );
  });
});
