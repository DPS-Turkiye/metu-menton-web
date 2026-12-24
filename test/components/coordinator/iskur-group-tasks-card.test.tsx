import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IskurGroupTasksCard } from "@/components/coordinator/iskur-group-tasks-card";
import { useIskurGroupTasks } from "@/hooks/use-iskur-group-tasks";
import { IskurGroupTaskScope } from "@/interfaces/iskur-group-tasks";
import {
  copyIskurGroupTasks,
  createIskurGroupTask,
  deleteIskurGroupTask,
  editIskurGroupTask,
  getIskurGroupTasks,
} from "@/lib/client/iskur-group-tasks";
import {
  createIskurGroupTasks,
  GROUP_TASK_ID,
  GROUP_WEEK,
  createIskurGroupTask as groupTask,
} from "@test/fixtures/iskur-group-tasks";
import { freezeDate, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-group-tasks", () => ({
  copyIskurGroupTasks: vi.fn(),
  createIskurGroupTask: vi.fn(),
  deleteIskurGroupTask: vi.fn(),
  editIskurGroupTask: vi.fn(),
  getIskurGroupTasks: vi.fn(),
}));

const TEAM = {
  scope: IskurGroupTaskScope.Team,
  targetId: "t2",
  name: "Dijital Dönüşüm ve Teknoloji",
};

/** The card with its hook, and a stand-in for the team's "Haftalık görev ver". */
function Harness() {
  const state = useIskurGroupTasks("program1");
  return (
    <>
      <button type="button" onClick={() => state.open(TEAM)}>
        open team
      </button>
      <IskurGroupTasksCard state={state} />
    </>
  );
}

async function renderCard() {
  renderWithQueryClient(<Harness />);
  return screen.findByText("Bilim Sohbetleri afişleri");
}

describe("IskurGroupTasksCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    freezeDate("2026-12-08T10:00:00Z");
    vi.mocked(getIskurGroupTasks).mockImplementation((_program, weekStart) =>
      Promise.resolve(
        createIskurGroupTasks({
          weekStart,
          editable: weekStart >= GROUP_WEEK,
          tasks: weekStart === GROUP_WEEK ? [groupTask()] : [],
        }),
      ),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows each task with where each team stands and the output", async () => {
    await renderCard();
    expect(screen.getByText("Birim: Kreatif ve Dijital Üretim")).toBeVisible();
    expect(
      screen.getByText(
        /Etkinlik · kişi başı ~2 sa · son tarih .* · çıktı istenir/,
      ),
    ).toBeVisible();
    expect(screen.getByText("A3 afiş için iki öneri")).toBeVisible();
    expect(screen.getByText("1/2 ekip tamamladı")).toBeVisible();
    expect(
      screen.getByText("Medya ve Kreatif Üretim: tamamlandı · 2 kişi görevi"),
    ).toBeVisible();
    expect(
      screen.getByText("Dijital Dönüşüm ve Teknoloji: açık · 0 kişi görevi"),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Çıktı" })).toHaveAttribute(
      "href",
      "https://example.test/afis.pdf",
    );
  });

  it("never links an output that is not a web address", async () => {
    vi.mocked(getIskurGroupTasks).mockResolvedValue(
      createIskurGroupTasks({
        tasks: [
          groupTask({
            teams: [
              {
                ...groupTask().teams[0]!,
                outputLink: "javascript:alert(1)",
              },
            ],
          }),
        ],
      }),
    );
    await renderCard();
    expect(
      screen.queryByRole("link", { name: "Çıktı" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a past week as a record, without changes", async () => {
    const user = userEvent.setup();
    await renderCard();
    await user.click(screen.getByRole("button", { name: "Önceki hafta" }));
    expect(
      await screen.findByText("Bu haftaya görev verilmemiş."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", {
        name: "Geçen haftanın görevlerini kopyala",
      }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sonraki hafta" }));
    expect(
      await screen.findByRole("button", { name: "Düzenle" }),
    ).toBeVisible();
  });

  it("gives a team a task from the dialog", async () => {
    vi.mocked(createIskurGroupTask).mockResolvedValue(createIskurGroupTasks());
    const user = userEvent.setup();
    await renderCard();
    await user.click(screen.getByRole("button", { name: "open team" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Dijital Dönüşüm ve Teknoloji için haftalık görev",
    });
    const submit = within(dialog).getByRole("button", { name: "Görevi ver" });
    expect(submit).toBeDisabled();
    await user.type(
      within(dialog).getByRole("textbox", { name: "Görev" }),
      "Afiş",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Süreyi artır" }),
    );
    expect(within(dialog).getByText("2 sa 30 dk")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Kaldır" }));
    expect(within(dialog).getByText("Yok")).toBeVisible();
    await user.click(within(dialog).getByRole("switch"));
    await user.click(submit);

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(createIskurGroupTask).toHaveBeenCalledWith(
      "program1",
      expect.objectContaining({
        scope: IskurGroupTaskScope.Team,
        targetId: "t2",
        title: "Afiş",
        estimatedMinutes: null,
        needsOutput: true,
      }),
    );
  });

  it("stops a task over 22.5 hours with a popup that Escape closes on its own", async () => {
    vi.mocked(createIskurGroupTask).mockResolvedValue(createIskurGroupTasks());
    const user = userEvent.setup();
    await renderCard();
    await user.click(screen.getByRole("button", { name: "open team" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Dijital Dönüşüm ve Teknoloji için haftalık görev",
    });
    await user.type(
      within(dialog).getByRole("textbox", { name: "Görev" }),
      "Afiş",
    );
    const hours = within(dialog).getByRole("textbox", {
      name: "Tahmini süre (saat)",
    });
    await user.clear(hours);
    await user.type(hours, "23");
    const submit = within(dialog).getByRole("button", { name: "Görevi ver" });
    await user.click(submit);
    const popup = screen.getByRole("dialog", {
      name: "Bir görev en fazla 22,5 saat olabilir",
    });
    expect(createIskurGroupTask).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(popup).not.toBeInTheDocument();
    expect(dialog).toBeInTheDocument();
    await user.clear(hours);
    await user.type(hours, "22,5");
    await user.click(submit);
    await waitFor(() =>
      expect(createIskurGroupTask).toHaveBeenCalledWith(
        "program1",
        expect.objectContaining({ title: "Afiş", estimatedMinutes: 1350 }),
      ),
    );
  });

  it.each(["30 saat", "7:30"])(
    "keeps hours it cannot read (%j) in the field and does not send them",
    async (text) => {
      const user = userEvent.setup();
      await renderCard();
      await user.click(screen.getByRole("button", { name: "open team" }));
      const dialog = await screen.findByRole("dialog");
      await user.type(
        within(dialog).getByRole("textbox", { name: "Görev" }),
        "Afiş",
      );
      await user.click(within(dialog).getByRole("button", { name: "Kaldır" }));
      const hours = within(dialog).getByRole("textbox", {
        name: "Tahmini süre (saat)",
      });
      await user.type(hours, text);
      await user.click(
        within(dialog).getByRole("button", { name: "Görevi ver" }),
      );
      await user.type(hours, "{Enter}");
      expect(createIskurGroupTask).not.toHaveBeenCalled();
      expect(hours).toHaveValue(text);
      expect(hours).toHaveAccessibleDescription(/Süreyi saat olarak yaz/);
    },
  );

  it("gives a task without an estimate when the hours are emptied", async () => {
    vi.mocked(createIskurGroupTask).mockResolvedValue(createIskurGroupTasks());
    const user = userEvent.setup();
    await renderCard();
    await user.click(screen.getByRole("button", { name: "open team" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Görev" }),
      "Afiş",
    );
    const hours = within(dialog).getByRole("textbox", {
      name: "Tahmini süre (saat)",
    });
    await user.clear(hours);
    await user.type(hours, "{Enter}");
    await waitFor(() =>
      expect(createIskurGroupTask).toHaveBeenCalledWith(
        "program1",
        expect.objectContaining({ title: "Afiş", estimatedMinutes: null }),
      ),
    );
  });

  it("edits and removes a task", async () => {
    vi.mocked(editIskurGroupTask).mockResolvedValue(createIskurGroupTasks());
    vi.mocked(deleteIskurGroupTask).mockResolvedValue(
      createIskurGroupTasks({ tasks: [] }),
    );
    const user = userEvent.setup();
    await renderCard();

    await user.click(screen.getByRole("button", { name: "Düzenle" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Görevi düzenle · Kreatif ve Dijital Üretim",
    });
    const save = within(dialog).getByRole("button", { name: "Kaydet" });
    expect(save).toBeDisabled();
    await user.type(
      within(dialog).getByRole("textbox", { name: "Görev" }),
      "!",
    );
    await user.click(save);
    await waitFor(() =>
      expect(editIskurGroupTask).toHaveBeenCalledWith(
        "program1",
        GROUP_TASK_ID,
        expect.objectContaining({ title: "Bilim Sohbetleri afişleri!" }),
      ),
    );

    await user.click(await screen.findByRole("button", { name: "Sil" }));
    const confirm = await screen.findByRole("dialog", {
      name: '"Bilim Sohbetleri afişleri" silinsin mi?',
    });
    await user.click(within(confirm).getByRole("button", { name: "Sil" }));
    expect(
      await screen.findByText(
        'Bu hafta için görev yok. Bir birimde ya da ekipte "Haftalık görev ver" ile ekleyin.',
      ),
    ).toBeVisible();
  });

  it("copies last week's tasks", async () => {
    vi.mocked(copyIskurGroupTasks).mockResolvedValue(createIskurGroupTasks());
    const user = userEvent.setup();
    await renderCard();
    await user.click(
      screen.getByRole("button", {
        name: "Geçen haftanın görevlerini kopyala",
      }),
    );
    expect(
      await screen.findByText("Kopyalanacak yeni görev yok."),
    ).toBeVisible();
  });

  it("says when the week cannot load", async () => {
    vi.mocked(getIskurGroupTasks).mockRejectedValue(new Error("olmadı"));
    renderWithQueryClient(<Harness />);
    expect(await screen.findByRole("alert")).toHaveTextContent("olmadı");
  });

  it("still says this week could not load while another week is shown", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurGroupTasks).mockImplementation((_program, weekStart) =>
      weekStart === GROUP_WEEK
        ? Promise.reject(new Error("olmadı"))
        : Promise.resolve(
            createIskurGroupTasks({ weekStart, editable: false, tasks: [] }),
          ),
    );
    renderWithQueryClient(<Harness />);
    expect(await screen.findByRole("alert")).toHaveTextContent("olmadı");
    await user.click(screen.getByRole("button", { name: "Önceki hafta" }));
    expect(
      await screen.findByText("Bu haftaya görev verilmemiş."),
    ).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("olmadı");
  });
});
