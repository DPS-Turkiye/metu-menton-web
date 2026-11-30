import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurTaskOutputsCard } from "@/components/coordinator/iskur-task-outputs-card";
import {
  downloadIskurProgramTaskOutput,
  getIskurTaskOutputs,
} from "@/lib/client/iskur-tasks";
import {
  createIskurTaskOutputs,
  OUTPUT_ID,
  TASK_ID,
} from "@test/fixtures/iskur-tasks";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-tasks", () => ({
  downloadIskurProgramTaskOutput: vi.fn(async () => undefined),
  getIskurTaskOutputs: vi.fn(),
}));

describe("IskurTaskOutputsCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists each task's files with a download link", async () => {
    vi.mocked(getIskurTaskOutputs).mockResolvedValue(createIskurTaskOutputs());
    renderWithQueryClient(<IskurTaskOutputsCard programId="p1" />);

    expect(
      await screen.findByRole("heading", { name: "Görev çıktıları" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 dosya")).toBeInTheDocument();
    expect(screen.getByText("Sponsor listesi: 10 firma")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Medya ve Kreatif Üretim · Mert Demir · son tarih 20 Kasım",
      ),
    ).toBeInTheDocument();
    vi.mocked(downloadIskurProgramTaskOutput).mockReturnValueOnce(
      new Promise<void>(() => {}),
    );
    await userEvent.click(
      screen.getByRole("button", {
        name: "afis-oneri.pdf",
      }),
    );
    await waitFor(() =>
      expect(downloadIskurProgramTaskOutput).toHaveBeenCalledWith(
        "p1",
        TASK_ID,
        OUTPUT_ID,
        "afis-oneri.pdf",
      ),
    );
    expect(
      screen.getByRole("button", { name: "afis-oneri.pdf" }),
    ).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText(/şu an kapalı/)).not.toBeInTheDocument();
  });

  it("says when nothing was handed in and when file storage is off", async () => {
    vi.mocked(getIskurTaskOutputs).mockResolvedValue(
      createIskurTaskOutputs({ enabled: false, tasks: [] }),
    );
    renderWithQueryClient(<IskurTaskOutputsCard programId="p1" />);

    expect(
      await screen.findByText("Henüz teslim edilen dosya yok."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Dosya yükleme şu an kapalı/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("says when the list could not be loaded", async () => {
    vi.mocked(getIskurTaskOutputs).mockRejectedValue(new Error("x"));
    renderWithQueryClient(<IskurTaskOutputsCard programId="p1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Görev çıktıları yüklenemedi.",
    );
  });
});
