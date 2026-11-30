import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurTaskDetailView } from "@/components/student/iskur-task-detail-view";
import { IskurTaskStatus } from "@/interfaces/iskur-tasks";
import { ClientApiError } from "@/lib/client/api";
import {
  deleteIskurTask,
  downloadIskurTaskOutput,
  getIskurTask,
  removeIskurTaskOutput,
  updateIskurTask,
  uploadIskurTaskOutput,
} from "@/lib/client/iskur-tasks";
import {
  createIskurTask,
  createIskurTaskOutputFile,
  createIskurTeamTasks,
  OUTPUT_ID,
  TASK_ID,
} from "@test/fixtures/iskur-tasks";
import { renderWithQueryClient } from "@test/test-utils";

const push = vi.fn();
vi.mock("@/lib/client/iskur-team-support", () => ({
  getIskurTeamSupports: vi.fn().mockResolvedValue({
    programId: "p1",
    teamId: "t1",
    teamName: "Medya ve Kreatif Üretim",
    teams: [],
    incoming: [],
    outgoing: [],
  }),
  getIskurTaskSupports: vi.fn().mockResolvedValue([]),
  openIskurTeamSupport: vi.fn(),
  answerIskurTeamSupport: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/client/iskur-tasks", () => ({
  deleteIskurTask: vi.fn(),
  getIskurTask: vi.fn(),
  downloadIskurTaskOutput: vi.fn(async () => undefined),
  removeIskurTaskOutput: vi.fn(),
  updateIskurTask: vi.fn(),
  uploadIskurTaskOutput: vi.fn(),
}));

/** The picker the "Dosya ekle" button opens; hidden from assistive tech, so found by its type. */
function fileInput() {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("no file input");
  return input;
}

describe("IskurTaskDetailView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lets the assignee record the time and output, then complete", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTask).mockResolvedValue(
      createIskurTask({ needsOutput: true, description: "A3 afiş" }),
    );
    vi.mocked(updateIskurTask).mockResolvedValue(
      createIskurTask({ status: IskurTaskStatus.Done, actualMinutes: 90 }),
    );
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);

    expect(
      await screen.findByRole("heading", { name: "Sponsor listesi: 10 firma" }),
    ).toBeInTheDocument();
    expect(screen.getByText("A3 afiş")).toBeInTheDocument();
    expect(screen.getByText("Teslim edilecek çıktı var")).toBeInTheDocument();
    const complete = screen.getByRole("button", { name: "Görevi tamamla" });
    expect(complete).toBeDisabled();
    expect(
      screen.getByText("Tamamlamak için gerçekleşen süreyi gir."),
    ).toBeInTheDocument();

    await user.type(
      screen.getByRole("textbox", { name: /Gerçekleşen süre/ }),
      "90",
    );
    await user.type(
      screen.getByRole("textbox", { name: /Çıktı bağlantısı/ }),
      "http://x",
    );
    expect(
      screen.getByText("Bağlantı https:// ile başlamalı.", {
        selector: "span",
      }),
    ).toBeInTheDocument();
    await user.clear(screen.getByRole("textbox", { name: /Çıktı bağlantısı/ }));
    await user.type(
      screen.getByRole("textbox", { name: "Çıktı notu" }),
      "Teslim edildi",
    );
    await user.click(complete);

    await waitFor(() => expect(updateIskurTask).toHaveBeenCalledTimes(1));
    expect(vi.mocked(updateIskurTask).mock.calls[0]?.[1]).toEqual({
      status: IskurTaskStatus.Done,
      actualMinutes: 90,
      outputLink: null,
      outputNote: "Teslim edildi",
      handoverReason: null,
    });
    expect(
      await screen.findByText(
        "Tamamlanan görev değiştirilemez; değiştirmek için önce yeniden aç.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Yeniden aç" }),
    ).toBeInTheDocument();
  });

  it("hands a task over to next week with a reason", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTask).mockResolvedValue(createIskurTask());
    vi.mocked(updateIskurTask).mockResolvedValue(
      createIskurTask({
        status: IskurTaskStatus.HandedOver,
        handoverReason: "Veri bekleniyor",
      }),
    );
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);
    await user.click(
      await screen.findByRole("button", { name: "Sonraki haftaya devret" }),
    );
    const confirm = screen.getByRole("button", { name: "Devret" });
    expect(confirm).toBeDisabled();
    await user.type(
      screen.getByRole("textbox", { name: "Gerekçe" }),
      "Veri bekleniyor",
    );
    await user.click(confirm);
    expect(
      await screen.findByText(
        "Sonraki haftaya devredildi · gerekçe: Veri bekleniyor",
      ),
    ).toBeInTheDocument();
  });

  it("shows a leader the recorded output read-only, with a safe link, and deletes after asking", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTask).mockResolvedValue(
      createIskurTask({
        canWork: false,
        canManage: true,
        status: IskurTaskStatus.Done,
        actualMinutes: 105,
        outputLink: "https://drive.example.test/afis.pdf",
      }),
    );
    vi.mocked(deleteIskurTask).mockResolvedValue(createIskurTeamTasks());
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);

    const link = await screen.findByRole("link", {
      name: "https://drive.example.test/afis.pdf",
    });
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByText("1 sa 45 dk")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Görevi tamamla" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Görevi sil" }));
    await user.click(screen.getByRole("button", { name: "Evet, sil" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/student/team"));
  });

  it("never turns a stored non-https output into a link", async () => {
    vi.mocked(getIskurTask).mockResolvedValue(
      createIskurTask({
        canWork: false,
        canManage: true,
        outputLink: "javascript:alert(1)",
      }),
    );
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);
    expect(await screen.findByText("javascript:alert(1)")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "javascript:alert(1)" }),
    ).not.toBeInTheDocument();
  });

  it("says a hidden task was not found", async () => {
    vi.mocked(getIskurTask).mockRejectedValue(new ClientApiError("x", 404));
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);
    expect(
      await screen.findByRole("heading", { name: "Görev bulunamadı." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ekibime dön" })).toHaveAttribute(
      "href",
      "/student/team",
    );
  });

  it("lets the assignee hand in a file and take it back", async () => {
    const user = userEvent.setup();
    const handedIn = createIskurTask({
      outputFiles: [createIskurTaskOutputFile()],
    });
    vi.mocked(getIskurTask).mockResolvedValue(createIskurTask());
    vi.mocked(uploadIskurTaskOutput).mockResolvedValue(handedIn);
    vi.mocked(removeIskurTaskOutput).mockResolvedValue(createIskurTask());
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);

    expect(
      await screen.findByText("Henüz dosya eklenmedi."),
    ).toBeInTheDocument();
    expect(screen.getByText(/en fazla 10 MB · 0\/5 dosya/)).toBeInTheDocument();
    expect(
      screen.getByText(/Danışan adı ya da görüşme notu içeren dosya ekleme/),
    ).toBeInTheDocument();
    const file = new File(["%PDF-1.4"], "afis-oneri.pdf", {
      type: "application/pdf",
    });
    await user.upload(fileInput(), file);
    await waitFor(() =>
      expect(uploadIskurTaskOutput).toHaveBeenCalledWith(TASK_ID, file),
    );

    vi.mocked(downloadIskurTaskOutput).mockReturnValueOnce(
      new Promise<void>(() => {}),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "afis-oneri.pdf" }),
    );
    await waitFor(() =>
      expect(downloadIskurTaskOutput).toHaveBeenCalledWith(
        TASK_ID,
        OUTPUT_ID,
        "afis-oneri.pdf",
      ),
    );
    expect(
      screen.getByRole("button", { name: "afis-oneri.pdf" }),
    ).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(/^2 MB · /)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Kaldır: afis-oneri.pdf" }),
    );
    await waitFor(() =>
      expect(removeIskurTaskOutput).toHaveBeenCalledWith(TASK_ID, OUTPUT_ID),
    );
    expect(
      await screen.findByText("Henüz dosya eklenmedi."),
    ).toBeInTheDocument();
  });

  it("stops adding at five files and locks a done task's files", async () => {
    const five = Array.from({ length: 5 }, (_, index) =>
      createIskurTaskOutputFile({
        id: `00000000-0000-4000-8000-0000000000e${index}`,
        fileName: `rapor-${index}.pdf`,
        canRemove: false,
      }),
    );
    vi.mocked(getIskurTask).mockResolvedValue(
      createIskurTask({
        status: IskurTaskStatus.Done,
        outputFiles: five,
        canAttach: false,
      }),
    );
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);

    expect(
      await screen.findByText(/Bu göreve en fazla 5 dosya eklenebilir/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /^rapor-\d\.pdf$/ }),
    ).toHaveLength(5);
    expect(screen.getByRole("button", { name: "Dosya ekle" })).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /^Kaldır: / }),
    ).not.toBeInTheDocument();
  });

  it("shows a leader the files to download, without any way to add or remove", async () => {
    vi.mocked(getIskurTask).mockResolvedValue(
      createIskurTask({
        canWork: false,
        canManage: true,
        canAttach: false,
        outputFiles: [createIskurTaskOutputFile({ canRemove: false })],
      }),
    );
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);

    expect(
      await screen.findByRole("button", {
        name: "afis-oneri.pdf",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Dosya ekle" }),
    ).not.toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(
      screen.queryByRole("button", { name: /^Kaldır: / }),
    ).not.toBeInTheDocument();
  });

  it("hides the upload while file storage is off", async () => {
    vi.mocked(getIskurTask).mockResolvedValue(
      createIskurTask({ outputFilesEnabled: false, canAttach: false }),
    );
    renderWithQueryClient(<IskurTaskDetailView taskId={TASK_ID} />);

    expect(
      await screen.findByRole("button", { name: "Görevi tamamla" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Dosyalar")).not.toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });
});
