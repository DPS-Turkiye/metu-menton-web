import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IskurTeamView } from "@/components/student/iskur-team-view";
import { IskurTaskKind, IskurTaskStatus } from "@/interfaces/iskur-tasks";
import { IskurTeamRole } from "@/interfaces/iskur-workspace";
import { Weekday } from "@/interfaces/mentor";
import { ClientApiError } from "@/lib/client/api";
import {
  getIskurTeamGroupTasks,
  markIskurGroupTaskDone,
} from "@/lib/client/iskur-group-tasks";
import {
  createIskurTask,
  deleteIskurTask,
  editIskurTask,
  getIskurTeamTasks,
} from "@/lib/client/iskur-tasks";
import {
  createIskurTeamGroupTask,
  createIskurTeamGroupTasks,
  GROUP_TASK_ID,
} from "@test/fixtures/iskur-group-tasks";
import {
  createIskurTeamMember,
  createIskurTeamTasks,
  MEMBER_ID,
  createIskurTask as taskFixture,
} from "@test/fixtures/iskur-tasks";
import { freezeDate, renderWithQueryClient } from "@test/test-utils";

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
vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurLeaderQueue: vi.fn().mockResolvedValue({
    weekStart: "2026-11-16",
    people: [],
  }),
  getIskurWeek: vi.fn().mockRejectedValue(new Error("not placed")),
}));
// The coordinator gave nothing unless a test says so, so the card stays out of the way.
vi.mock("@/lib/client/iskur-group-tasks", () => ({
  getIskurTeamGroupTasks: vi.fn(),
  markIskurGroupTaskDone: vi.fn(),
  reopenIskurGroupTask: vi.fn(),
}));
vi.mock("@/lib/client/iskur-tasks", () => ({
  createIskurTask: vi.fn(),
  deleteIskurTask: vi.fn(),
  editIskurTask: vi.fn(),
  getIskurTeamTasks: vi.fn(),
}));

describe("IskurTeamView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurTeamTasks).mockResolvedValue(createIskurTeamTasks());
    vi.mocked(getIskurTeamGroupTasks).mockImplementation(async (weekStart) =>
      createIskurTeamGroupTasks({ weekStart, tasks: [] }),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("lets a leader turn the coordinator's task into a person task and mark it done", async () => {
    // A Tuesday, so this week is GROUP_WEEK, the week the done answer below belongs to.
    freezeDate("2026-12-08T10:00:00Z");
    const user = userEvent.setup();
    vi.mocked(getIskurTeamGroupTasks).mockImplementation(async (weekStart) =>
      createIskurTeamGroupTasks({ weekStart }),
    );
    vi.mocked(markIskurGroupTaskDone).mockImplementation(async () =>
      createIskurTeamGroupTasks({
        tasks: [
          createIskurTeamGroupTask({
            done: true,
            completedByName: "Zeynep Kaya",
            outputNote: "Drive klasörü",
          }),
        ],
      }),
    );
    renderWithQueryClient(<IskurTeamView />);

    const card = await screen.findByRole("region", {
      name: "Koordinatörün bu haftaki görevleri",
    });
    expect(
      within(card).getByText("Birim görevi · Veren: Selin Er"),
    ).toBeVisible();
    expect(within(card).getByText("Henüz kişi görevi yok")).toBeVisible();
    expect(within(card).getByText("Açık")).toBeVisible();

    await user.click(
      within(card).getByRole("button", { name: "Göreve dönüştür" }),
    );
    const form = screen.getByRole("region", { name: /^Görev ata/ });
    const title = within(form).getByRole("textbox", { name: "Görev" });
    expect(title).toHaveValue("Bilim Sohbetleri afişleri");
    expect(title).toHaveFocus();
    expect(
      within(form).getByText(
        "Koordinatörün görevinden: Bilim Sohbetleri afişleri",
      ),
    ).toBeVisible();
    await user.click(
      within(form).getByRole("button", { name: "Bağlantıyı kaldır" }),
    );
    expect(
      within(form).queryByText(/^Koordinatörün görevinden/),
    ).not.toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "Tamamlandı" }));
    const dialog = await screen.findByRole("dialog", {
      name: '"Bilim Sohbetleri afişleri" tamamlandı',
    });
    expect(
      within(dialog).getByText(
        "Bu görev çıktı istiyor: bir bağlantı ya da not ekle.",
      ),
    ).toBeVisible();
    const confirm = within(dialog).getByRole("button", {
      name: "Tamamlandı olarak işaretle",
    });
    expect(confirm).toBeDisabled();
    await user.type(
      within(dialog).getByRole("textbox", { name: "Not" }),
      "Drive klasörü",
    );
    await user.click(confirm);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(markIskurGroupTaskDone).toHaveBeenCalledWith(GROUP_TASK_ID, {
      outputLink: null,
      outputNote: "Drive klasörü",
    });
    expect(
      within(card).getByText(
        "Henüz kişi görevi yok · Zeynep Kaya tamamlandı olarak işaretledi",
      ),
    ).toBeVisible();
    expect(within(card).getByText("Drive klasörü")).toBeVisible();
    expect(within(card).getByRole("button", { name: "Geri al" })).toBeVisible();
  });

  it("asks before a conversion replaces a half-written task", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTeamGroupTasks).mockImplementation(async (weekStart) =>
      createIskurTeamGroupTasks({ weekStart }),
    );
    renderWithQueryClient(<IskurTeamView />);
    const card = await screen.findByRole("region", {
      name: "Koordinatörün bu haftaki görevleri",
    });
    const form = screen.getByRole("region", { name: /^Görev ata/ });
    const title = within(form).getByRole("textbox", { name: "Görev" });
    await user.type(title, "Yarım");

    await user.click(
      within(card).getByRole("button", { name: "Göreve dönüştür" }),
    );
    let dialog = await screen.findByRole("dialog", {
      name: "Görev ata formundakiler silinsin mi?",
    });
    await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
    expect(title).toHaveValue("Yarım");

    await user.click(
      within(card).getByRole("button", { name: "Göreve dönüştür" }),
    );
    dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Değiştir" }));
    expect(title).toHaveValue("Bilim Sohbetleri afişleri");
    expect(title).toHaveFocus();
  });

  it("focuses the form for a new conversion only, not when the form comes back after a week without it", async () => {
    freezeDate("2026-12-08T10:00:00Z");
    const user = userEvent.setup();
    vi.mocked(getIskurTeamTasks).mockImplementation(async (weekStart) =>
      createIskurTeamTasks({ canAssign: weekStart === "2026-12-07" }),
    );
    vi.mocked(getIskurTeamGroupTasks).mockImplementation(async (weekStart) =>
      createIskurTeamGroupTasks({ weekStart }),
    );
    renderWithQueryClient(<IskurTeamView />);
    const card = await screen.findByRole("region", {
      name: "Koordinatörün bu haftaki görevleri",
    });
    await user.click(
      within(card).getByRole("button", { name: "Göreve dönüştür" }),
    );
    expect(
      within(screen.getByRole("region", { name: /^Görev ata/ })).getByRole(
        "textbox",
        { name: "Görev" },
      ),
    ).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Önceki hafta" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: /^Görev ata/ }),
      ).not.toBeInTheDocument(),
    );
    const next = screen.getByRole("button", { name: "Sonraki hafta" });
    await user.click(next);
    const form = await screen.findByRole("region", { name: /^Görev ata/ });
    expect(
      within(form).getByRole("textbox", { name: "Görev" }),
    ).not.toHaveFocus();
    expect(next).toHaveFocus();
  });

  it("names the week when another week is shown", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTeamGroupTasks).mockImplementation(async (weekStart) =>
      createIskurTeamGroupTasks({ weekStart }),
    );
    renderWithQueryClient(<IskurTeamView />);
    await screen.findByRole("region", {
      name: "Koordinatörün bu haftaki görevleri",
    });
    await user.click(screen.getByRole("button", { name: "Önceki hafta" }));
    const card = await screen.findByRole("region", {
      name: /^Koordinatörün görevleri · /,
    });
    // Last week is still open to the leader.
    expect(
      within(card).getByRole("button", { name: "Göreve dönüştür" }),
    ).toBeVisible();
  });

  it("shows a member the coordinator's tasks to read", async () => {
    vi.mocked(getIskurTeamTasks).mockResolvedValue(
      createIskurTeamTasks({
        viewerRole: IskurTeamRole.Member,
        canAssign: false,
      }),
    );
    vi.mocked(getIskurTeamGroupTasks).mockImplementation(async (weekStart) =>
      createIskurTeamGroupTasks({
        weekStart,
        canManage: false,
        tasks: [
          createIskurTeamGroupTask({
            done: true,
            personTaskCount: 2,
            outputLink: "https://example.test/afis.pdf",
          }),
        ],
      }),
    );
    renderWithQueryClient(<IskurTeamView />);
    const card = await screen.findByRole("region", {
      name: "Koordinatörün bu haftaki görevleri",
    });
    expect(
      within(card).getByText(
        "Koordinatörün ekibine ya da birimine verdiği görevler. Liderlerin bunları kişi görevlerine dönüştürür.",
      ),
    ).toBeVisible();
    expect(within(card).getByText("2 kişi görevi")).toBeVisible();
    expect(within(card).getByRole("link", { name: "Çıktı" })).toHaveAttribute(
      "href",
      "https://example.test/afis.pdf",
    );
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
  });

  it("never links an output that is not a web address", async () => {
    vi.mocked(getIskurTeamGroupTasks).mockImplementation(async (weekStart) =>
      createIskurTeamGroupTasks({
        weekStart,
        tasks: [
          createIskurTeamGroupTask({
            done: true,
            outputLink: "javascript:alert(1)",
            outputNote: "Drive",
          }),
        ],
      }),
    );
    renderWithQueryClient(<IskurTeamView />);
    const card = await screen.findByRole("region", {
      name: "Koordinatörün bu haftaki görevleri",
    });
    expect(within(card).getByText("Drive")).toBeVisible();
    expect(within(card).queryByRole("link")).not.toBeInTheDocument();
  });

  it("says when the coordinator's tasks cannot load", async () => {
    vi.mocked(getIskurTeamGroupTasks).mockRejectedValue(new Error("olmadı"));
    renderWithQueryClient(<IskurTeamView />);
    expect(await screen.findByText("olmadı")).toBeVisible();
  });

  it("shows a leader the team's tasks by person and the Görev ata form", async () => {
    const user = userEvent.setup();
    vi.mocked(createIskurTask).mockResolvedValue(createIskurTeamTasks());
    renderWithQueryClient(<IskurTeamView />);

    expect(
      await screen.findByRole("heading", { name: "Medya ve Kreatif Üretim" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ekip lideri görünümü")).toBeInTheDocument();
    expect(screen.getByText("12 sa planlı / 16 sa 30 dk")).toBeInTheDocument();
    expect(
      screen.getByText(/^Görev günleri henüz belli değil/),
    ).toBeInTheDocument();
    const task = screen.getByRole("link", {
      name: /Sponsor listesi: 10 firma/,
    });
    expect(task).toHaveAttribute(
      "href",
      "/student/team/tasks/00000000-0000-4000-8000-0000000000b1",
    );

    const form = screen.getByRole("region", { name: /^Görev ata/ });
    expect(
      within(form).getByRole("button", { name: "Görevi ata" }),
    ).toBeDisabled();
    await user.type(
      within(form).getByRole("textbox", { name: "Görev" }),
      "Afiş",
    );
    await user.click(within(form).getByRole("button", { name: "Etkinlik" }));
    await user.click(
      within(form).getByRole("button", { name: "Süreyi 30 dakika artır" }),
    );
    expect(
      within(form).getByText("Mert Demir: 12 sa → 14 sa 30 dk / 16 sa 30 dk"),
    ).toBeInTheDocument();
    await user.click(within(form).getByRole("button", { name: "Görevi ata" }));

    await waitFor(() => expect(createIskurTask).toHaveBeenCalledTimes(1));
    expect(vi.mocked(createIskurTask).mock.calls[0]?.[0]).toMatchObject({
      assigneeId: MEMBER_ID,
      title: "Afiş",
      estimatedMinutes: 150,
    });
  });

  it("warns when the new task goes over the assignee's target", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTeamTasks).mockResolvedValue(
      createIskurTeamTasks({
        members: [createIskurTeamMember({ plannedMinutes: 900 })],
      }),
    );
    renderWithQueryClient(<IskurTeamView />);
    const form = await screen.findByRole("region", { name: /^Görev ata/ });
    await user.click(
      within(form).getByRole("button", { name: "Süreyi 30 dakika artır" }),
    );
    expect(within(form).getByText(/hedef aşılıyor/)).toBeInTheDocument();
  });

  it("stops a task over 22.5 hours with a popup, and sends one at the limit", async () => {
    const user = userEvent.setup();
    vi.mocked(createIskurTask).mockResolvedValue(createIskurTeamTasks());
    renderWithQueryClient(<IskurTeamView />);
    const form = await screen.findByRole("region", { name: /^Görev ata/ });
    await user.type(
      within(form).getByRole("textbox", { name: "Görev" }),
      "Rehber",
    );
    const hours = within(form).getByRole("textbox", {
      name: "Tahmini süre (saat)",
    });
    expect(hours).toHaveValue("2");
    await user.clear(hours);
    await user.type(hours, "22,5");
    await user.click(
      within(form).getByRole("button", { name: "Süreyi 30 dakika artır" }),
    );
    expect(hours).toHaveValue("23");
    const submit = within(form).getByRole("button", { name: "Görevi ata" });
    await user.click(submit);

    const popup = screen.getByRole("dialog", {
      name: "Bir görev en fazla 22,5 saat olabilir",
    });
    expect(createIskurTask).not.toHaveBeenCalled();
    await user.click(within(popup).getByRole("button", { name: "Tamam" }));
    expect(popup).not.toBeInTheDocument();
    // What was written is still there.
    expect(within(form).getByRole("textbox", { name: "Görev" })).toHaveValue(
      "Rehber",
    );

    await user.click(
      within(form).getByRole("button", { name: "Süreyi 30 dakika azalt" }),
    );
    await user.click(submit);
    await waitFor(() => expect(createIskurTask).toHaveBeenCalledTimes(1));
    expect(vi.mocked(createIskurTask).mock.calls[0]?.[0]).toMatchObject({
      estimatedMinutes: 1350,
    });
  });

  it.each(["30 saat", "7:30", "16,25", " "])(
    "keeps hours it cannot read (%j) in the field and does not send them",
    async (text) => {
      const user = userEvent.setup();
      renderWithQueryClient(<IskurTeamView />);
      const form = await screen.findByRole("region", { name: /^Görev ata/ });
      await user.type(
        within(form).getByRole("textbox", { name: "Görev" }),
        "Afiş",
      );
      const hours = within(form).getByRole("textbox", {
        name: "Tahmini süre (saat)",
      });
      await user.clear(hours);
      await user.type(hours, text);
      const submit = within(form).getByRole("button", { name: "Görevi ata" });
      await user.click(submit);
      await user.type(hours, "{Enter}");
      expect(createIskurTask).not.toHaveBeenCalled();
      expect(hours).toHaveValue(text);
      expect(hours).toBeInvalid();
      expect(hours).toHaveAccessibleDescription(/Süreyi saat olarak yaz/);

      // The buttons put a real value back.
      await user.click(
        within(form).getByRole("button", { name: "Süreyi 30 dakika artır" }),
      );
      expect(hours).not.toHaveAccessibleDescription();
      expect(submit).toBeEnabled();
    },
  );

  it("sends typed hours with Enter, and starts the next form over", async () => {
    const user = userEvent.setup();
    vi.mocked(createIskurTask).mockResolvedValue(createIskurTeamTasks());
    renderWithQueryClient(<IskurTeamView />);
    const form = await screen.findByRole("region", { name: /^Görev ata/ });
    await user.type(
      within(form).getByRole("textbox", { name: "Görev" }),
      "Afiş",
    );
    const hours = within(form).getByRole("textbox", {
      name: "Tahmini süre (saat)",
    });
    await user.clear(hours);
    await user.type(hours, "16{Enter}");
    await waitFor(() => expect(createIskurTask).toHaveBeenCalledTimes(1));
    expect(vi.mocked(createIskurTask).mock.calls[0]?.[0]).toMatchObject({
      estimatedMinutes: 960,
    });
    await waitFor(() => expect(hours).toHaveValue("2"));
  });

  it("takes a due date the assignee does not work on, with a note", async () => {
    const user = userEvent.setup();
    vi.mocked(createIskurTask).mockResolvedValue(createIskurTeamTasks());
    vi.mocked(getIskurTeamTasks).mockResolvedValue(
      createIskurTeamTasks({
        members: [createIskurTeamMember({ workDays: [Weekday.Tuesday] })],
      }),
    );
    renderWithQueryClient(<IskurTeamView />);
    const form = await screen.findByRole("region", { name: /^Görev ata/ });
    await user.type(
      within(form).getByRole("textbox", { name: "Görev" }),
      "Afiş",
    );
    const due = within(form).getByLabelText(/^Son tarih/);
    await user.clear(due);
    // A Saturday.
    await user.type(due, "2099-11-21");
    expect(
      within(form).getByText(
        "Bu gün Mert Demir için görev günü değil; yine de seçebilirsin.",
      ),
    ).toBeVisible();
    await user.click(within(form).getByRole("button", { name: "Görevi ata" }));
    await waitFor(() => expect(createIskurTask).toHaveBeenCalledTimes(1));
    expect(vi.mocked(createIskurTask).mock.calls[0]?.[0]).toMatchObject({
      dueDate: "2099-11-21",
    });
  });

  it("shows a member only their own tasks, without the form, and the roster", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTeamTasks).mockResolvedValue(
      createIskurTeamTasks({
        viewerRole: IskurTeamRole.Member,
        canAssign: false,
        members: [
          createIskurTeamMember({
            tasks: [
              taskFixture({
                id: "done",
                title: "Fotoğraf arşivi",
                status: IskurTaskStatus.Done,
              }),
              taskFixture({
                id: "over",
                title: "Web içerik",
                status: IskurTaskStatus.HandedOver,
              }),
            ],
          }),
        ],
      }),
    );
    renderWithQueryClient(<IskurTeamView />);
    expect(
      await screen.findByText("Bu haftaki görevlerin"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: /^Görev ata/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Ekip lideri görünümü")).not.toBeInTheDocument();
    const links = screen.getAllByRole("link", {
      name: /Fotoğraf arşivi|Web içerik/,
    });
    expect(links.map((link) => link.textContent)).toEqual([
      expect.stringContaining("Web içerik"),
      expect.stringContaining("Fotoğraf arşivi"),
    ]);

    await user.click(screen.getByRole("tab", { name: /Üyeler/ }));
    const roster = screen.getByRole("region", { name: "Ekipteki kişiler" });
    expect(within(roster).getAllByText("Ekip lideri")).toHaveLength(2);
    expect(within(roster).getByText("Mert Demir")).toBeInTheDocument();
  });

  describe("a leader's task actions", () => {
    const MERT = createIskurTeamMember();
    const OTHER_ID = "00000000-0000-4000-8000-0000000000a9";
    const team = createIskurTeamTasks({
      members: [
        createIskurTeamMember({
          tasks: [taskFixture({ canManage: true })],
        }),
        createIskurTeamMember({
          userId: OTHER_ID,
          fullName: "Aslı Yıldız",
          tasks: [],
        }),
      ],
    });

    async function openMenu(action: string) {
      const user = userEvent.setup();
      vi.mocked(getIskurTeamTasks).mockResolvedValue(team);
      renderWithQueryClient(<IskurTeamView />);
      await user.click(
        await screen.findByRole("button", {
          name: "Sponsor listesi: 10 firma: diğer işlemler",
        }),
      );
      await user.click(screen.getByRole("button", { name: action }));
      return user;
    }

    it("edits a task in the form and saves only a change", async () => {
      vi.mocked(editIskurTask).mockResolvedValue(team);
      const user = await openMenu("Düzenle");

      const form = screen.getByRole("region", {
        name: `Görevi düzenle · ${MERT.fullName}`,
      });
      const save = within(form).getByRole("button", { name: "Kaydet" });
      expect(save).toBeDisabled();
      const title = within(form).getByRole("textbox", { name: "Görev" });
      expect(title).toHaveValue("Sponsor listesi: 10 firma");
      await user.clear(title);
      await user.type(title, "Sponsor listesi: 15 firma");
      await user.click(save);

      await waitFor(() => expect(editIskurTask).toHaveBeenCalledTimes(1));
      expect(vi.mocked(editIskurTask).mock.calls[0]).toMatchObject([
        taskFixture().id,
        { title: "Sponsor listesi: 15 firma", assigneeId: MEMBER_ID },
      ]);
      expect(createIskurTask).not.toHaveBeenCalled();
      expect(await screen.findByText("Görev güncellendi.")).toBeVisible();
      expect(
        screen.getByRole("button", { name: "Görevi ata" }),
      ).toBeInTheDocument();
    });

    it("gives a task to another member", async () => {
      vi.mocked(editIskurTask).mockResolvedValue(team);
      const user = await openMenu("Başka üyeye ata");

      const form = screen.getByRole("region", { name: "Başka üyeye ata" });
      // The task's own date has passed, so whoever takes it gets a new one.
      const due = within(form).getByLabelText(/^Son tarih/);
      await user.clear(due);
      await user.type(due, "2099-11-20");
      await user.click(
        within(form).getByRole("button", { name: "Aslı Yıldız" }),
      );
      await user.click(within(form).getByRole("button", { name: "Kaydet" }));
      await waitFor(() =>
        expect(vi.mocked(editIskurTask).mock.calls[0]?.[1]).toMatchObject({
          assigneeId: OTHER_ID,
        }),
      );
    });

    it("asks before cancelling a task", async () => {
      vi.mocked(deleteIskurTask).mockResolvedValue(team);
      const user = await openMenu("İptal et");

      const dialog = screen.getByRole("dialog", {
        name: "Görev iptal edilsin mi?",
      });
      await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
      expect(deleteIskurTask).not.toHaveBeenCalled();

      await user.click(
        screen.getByRole("button", {
          name: "Sponsor listesi: 10 firma: diğer işlemler",
        }),
      );
      await user.click(screen.getByRole("button", { name: "İptal et" }));
      await user.click(screen.getByRole("button", { name: "Görevi iptal et" }));
      await waitFor(() =>
        expect(vi.mocked(deleteIskurTask).mock.calls[0]?.[0]).toBe(
          taskFixture().id,
        ),
      );
      expect(await screen.findByText("Görev iptal edildi.")).toBeVisible();
    });

    it("offers no edit on a done task, which is locked", async () => {
      vi.mocked(getIskurTeamTasks).mockResolvedValue(
        createIskurTeamTasks({
          members: [
            createIskurTeamMember({
              tasks: [
                taskFixture({
                  canManage: true,
                  status: IskurTaskStatus.Done,
                }),
              ],
            }),
          ],
        }),
      );
      const user = userEvent.setup();
      renderWithQueryClient(<IskurTeamView />);
      await user.click(
        await screen.findByRole("button", { name: /diğer işlemler/ }),
      );
      expect(screen.queryByRole("button", { name: "Düzenle" })).toBeNull();
      expect(
        screen.getByRole("button", { name: "İptal et" }),
      ).toBeInTheDocument();
    });

    it("refuses a second contribution project before it is sent", async () => {
      vi.mocked(getIskurTeamTasks).mockResolvedValue(
        createIskurTeamTasks({
          members: [
            createIskurTeamMember({
              tasks: [
                taskFixture({
                  title: "Staj rehberi",
                  kind: IskurTaskKind.ContributionProject,
                }),
              ],
            }),
          ],
        }),
      );
      const user = userEvent.setup();
      renderWithQueryClient(<IskurTeamView />);
      const form = await screen.findByRole("region", { name: /^Görev ata/ });
      expect(
        within(form).getByText(/zaten var \(Staj rehberi\)/),
      ).toBeVisible();
      await user.type(
        within(form).getByRole("textbox", { name: "Görev" }),
        "İkinci proje",
      );
      const submit = within(form).getByRole("button", { name: "Görevi ata" });
      expect(submit).toBeEnabled();
      await user.click(
        within(form).getByRole("button", { name: "Katkı projesi" }),
      );
      expect(submit).toBeDisabled();
    });

    it("lists another member's tasks, and starts a task for them from their row", async () => {
      vi.mocked(getIskurTeamTasks).mockResolvedValue(team);
      const user = userEvent.setup();
      renderWithQueryClient(<IskurTeamView />);
      await user.click(
        await screen.findByRole("button", {
          name: "Aslı Yıldız görevlerini göster",
        }),
      );
      const shown = screen.getByRole("region", {
        name: "Aslı Yıldız · bu haftaki görevler",
      });
      expect(within(shown).getByText("Bu hafta için görev yok.")).toBeVisible();
      await user.click(
        screen.getByRole("button", { name: /^Görev ata · Aslı Yıldız/ }),
      );
      expect(
        screen.getByRole("region", { name: "Görev ata · Aslı Yıldız" }),
      ).toBeVisible();
    });
  });

  it("says when the intern is not placed yet, and offers a retry on a failure", async () => {
    vi.mocked(getIskurTeamTasks).mockRejectedValue(
      new ClientApiError("x", 404),
    );
    renderWithQueryClient(<IskurTeamView />);
    expect(
      await screen.findByRole("heading", {
        name: "Henüz bir ekibe yerleştirilmedin",
      }),
    ).toBeInTheDocument();
  });

  it("offers a retry when the team could not load", async () => {
    vi.mocked(getIskurTeamTasks).mockRejectedValue(
      new ClientApiError("x", 500),
    );
    renderWithQueryClient(<IskurTeamView />);
    expect(
      await screen.findByText(
        "Ekip bilgileri yüklenemedi.",
        {},
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Yeniden dene" }),
    ).toBeInTheDocument();
  });
});
