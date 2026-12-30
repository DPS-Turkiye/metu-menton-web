import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurWorkspaceView } from "@/components/coordinator/iskur-workspace-view";
import { IskurGroupTaskScope } from "@/interfaces/iskur-group-tasks";
import {
  IskurAnnouncementMail,
  IskurAnnouncementState,
  IskurTeamRole,
  IskurWarning,
} from "@/interfaces/iskur-workspace";
import {
  createIskurGroupTask,
  getIskurGroupTasks,
} from "@/lib/client/iskur-group-tasks";
import { getIskurInterns } from "@/lib/client/iskur-interns";
import {
  downloadIskurApplicationDocument,
  getIskurApplications,
  replaceIskurUnitSkills,
} from "@/lib/client/iskur-onboarding";
import { getIskurTeamChanges } from "@/lib/client/iskur-team-change";
import {
  announceIskurTeams,
  createDefaultIskurStructure,
  createIskurTeam,
  createIskurUnit,
  deleteIskurTeam,
  deleteIskurUnit,
  finalizeIskurPlacements,
  getIskurWorkspace,
  placeIskurIntern,
  unplaceIskurIntern,
  updateIskurTeam,
  updateIskurUnit,
} from "@/lib/client/iskur-workspace";
import { reportWeekStart } from "@/lib/peer-reports";
import { iskurInternList } from "@test/fixtures/iskur-interns";
import { applications, KREATIF } from "@test/fixtures/iskur-onboarding";
import { iskurTeamChange } from "@test/fixtures/iskur-team-change";
import {
  iskurPerson,
  iskurPlacement,
  iskurWorkspace,
} from "@test/fixtures/iskur-workspace";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/coordinator/program-detail-frame", () => ({
  ProgramDetailFrame: ({
    children,
  }: {
    children: (detail: unknown) => ReactNode;
  }) => <>{children({})}</>,
}));
vi.mock("@/lib/client/iskur-workspace", () => ({
  announceIskurTeams: vi.fn(),
  createDefaultIskurStructure: vi.fn(),
  createIskurTeam: vi.fn(),
  createIskurUnit: vi.fn(),
  deleteIskurTeam: vi.fn(),
  deleteIskurUnit: vi.fn(),
  finalizeIskurPlacements: vi.fn(),
  getIskurWorkspace: vi.fn(),
  placeIskurIntern: vi.fn(),
  unplaceIskurIntern: vi.fn(),
  updateIskurTeam: vi.fn(),
  updateIskurUnit: vi.fn(),
}));

vi.mock("@/lib/client/iskur-team-change", () => ({
  getIskurTeamChanges: vi.fn().mockResolvedValue({
    programId: "p1",
    requests: [],
  }),
  declineIskurTeamChange: vi.fn(),
}));

vi.mock("@/lib/client/iskur-assessment-statement", () => ({
  getIskurAssessmentStatements: vi.fn().mockResolvedValue({
    programId: "p1",
    pendingCount: 0,
    statements: [],
  }),
  decideIskurAssessmentStatement: vi.fn(),
}));

vi.mock("@/lib/client/iskur-interns", () => ({
  getIskurInterns: vi.fn(),
  addIskurInterns: vi.fn(),
  removeIskurIntern: vi.fn(),
}));

vi.mock("@/lib/client/iskur-tasks", () => ({
  getIskurTaskOutputs: vi.fn().mockResolvedValue({
    programId: "p1",
    enabled: true,
    tasks: [],
  }),
  downloadIskurProgramTaskOutput: vi.fn(),
}));

// No tasks of the week, so their "Düzenle" and "Sil" stay out of the unit and team buttons.
vi.mock("@/lib/client/iskur-group-tasks", () => ({
  getIskurGroupTasks: vi.fn(async (_programId: string, weekStart: string) => ({
    weekStart,
    editable: true,
    tasks: [],
  })),
  createIskurGroupTask: vi.fn(),
  editIskurGroupTask: vi.fn(),
  deleteIskurGroupTask: vi.fn(),
  copyIskurGroupTasks: vi.fn(),
}));

vi.mock("@/components/coordinator/iskur-report-frequency-card", () => ({
  IskurReportFrequencyCard: ({ programId }: { programId: string }) => (
    <p>report frequency of {programId}</p>
  ),
}));
vi.mock("@/components/coordinator/iskur-week-tracking-card", () => ({
  IskurWeekTrackingCard: ({ programId }: { programId: string }) => (
    <p>weekly logs of {programId}</p>
  ),
}));
vi.mock("@/lib/client/iskur-onboarding", () => ({
  getIskurApplications: vi.fn(),
  replaceIskurUnitSkills: vi.fn(),
  downloadIskurApplicationDocument: vi.fn(async () => undefined),
}));

const workspace = iskurWorkspace();
const noForms = { ...applications(), applications: [], drafts: 0 };

/** Deniz from the pool has sent the onboarding form. */
function denizSent() {
  const base = applications();
  const [form] = base.applications;
  if (!form) throw new Error("fixture has no application");
  return {
    ...base,
    applications: [{ ...form, userId: "u-pool", fullName: "Deniz Arslan" }],
  };
}

async function renderView() {
  renderWithQueryClient(<IskurWorkspaceView programId="p1" />);
  await screen.findByRole("heading", { name: "Kreatif ve Dijital Üretim" });
}

describe("IskurWorkspaceView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurWorkspace).mockResolvedValue(workspace);
    vi.mocked(getIskurApplications).mockResolvedValue(noForms);
    vi.mocked(getIskurInterns).mockResolvedValue(iskurInternList([]));
    for (const change of [
      createDefaultIskurStructure,
      createIskurTeam,
      createIskurUnit,
      deleteIskurTeam,
      deleteIskurUnit,
      finalizeIskurPlacements,
      placeIskurIntern,
      unplaceIskurIntern,
      updateIskurTeam,
      updateIskurUnit,
    ]) {
      vi.mocked(change).mockResolvedValue(workspace);
    }
  });

  it("shows units, teams with leaders and sub-groups, warnings and the unplaced pool", async () => {
    await renderView();

    expect(
      screen.getByText("3 stajyer · 2 yerleştirildi · 1 kesinleşti · 1 lider"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Birim koordinatörü: Selin Er"),
    ).toBeInTheDocument();
    const media = screen.getByRole("region", {
      name: /^Medya ve Kreatif Üretim/,
    });
    expect(
      within(media).getByText("Medya ve Kreatif Üretim · 2/9 kişi"),
    ).toBeInTheDocument();
    expect(within(media).getByText("Ekip 9 kişi değil")).toBeInTheDocument();
    expect(within(media).getByText("Ekip lideri")).toBeInTheDocument();
    expect(
      within(media).getByText("Üye · lideri Ayşe Yıldız"),
    ).toBeInTheDocument();
    expect(within(media).getByText("Geçici")).toBeInTheDocument();
    expect(within(media).getByText("Kesin")).toBeInTheDocument();
    expect(
      within(media).getByText("3 gün · 6 sa mentorluk · 16,5 sa ekip"),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: /^Dijital Dönüşüm ve Teknoloji/ }),
      ).getByText("Bu ekipte henüz kimse yok."),
    ).toBeInTheDocument();
    expect(screen.getByText("Yerleştirilmemiş (1)")).toBeInTheDocument();
    expect(screen.getByText("weekly logs of p1")).toBeInTheDocument();
    expect(
      screen.getByText("Endüstri Mühendisliği · İŞKUR · Rozet bekleniyor"),
    ).toBeInTheDocument();
  });

  it("shows who still waits for the Akran Mentoru badge, and still places them", async () => {
    vi.mocked(getIskurWorkspace).mockResolvedValue(
      iskurWorkspace({
        pool: [
          iskurPerson(),
          iskurPerson({
            userId: "u-mentor",
            fullName: "Zeynep Kaya",
            peerMentor: true,
          }),
        ],
      }),
    );
    const user = userEvent.setup();
    await renderView();

    expect(
      screen.getByText("Endüstri Mühendisliği · İŞKUR · Akran mentoru"),
    ).toBeInTheDocument();
    const media = screen.getByRole("region", {
      name: /^Medya ve Kreatif Üretim/,
    });
    // Both placed people in the fixture have no badge yet.
    expect(within(media).getAllByText("Rozet bekleniyor")).toHaveLength(2);

    await user.click(
      screen.getByRole("button", { name: "Deniz Arslan kişisini yerleştir" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getAllByText("Rozet bekleniyor")).toHaveLength(2);
    expect(
      within(dialog).getByText(
        /Yerleştirilip ekibinde çalışabilir; rozet gelince mentorluk da verebilir\./,
      ),
    ).toBeInTheDocument();
    // The weekly mentoring time stays the coordinator's to set, as before the badge.
    expect(
      within(dialog).getByLabelText("Haftalık mentorluk süresi (saat)"),
    ).toBeEnabled();
    await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));

    await user.click(
      screen.getByRole("button", { name: "Zeynep Kaya kişisini yerleştir" }),
    );
    const mentorDialog = await screen.findByRole("dialog");
    expect(within(mentorDialog).queryByText("Rozet bekleniyor")).toBeNull();
  });

  it("places someone from the pool as a leader with their own mentoring time", async () => {
    const user = userEvent.setup();
    await renderView();

    await user.click(
      screen.getByRole("button", { name: "Deniz Arslan kişisini yerleştir" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.selectOptions(
      within(dialog).getByLabelText("Ekip"),
      "Dijital Dönüşüm ve Teknoloji",
    );
    await user.click(within(dialog).getByLabelText("Ekip lideri"));
    expect(within(dialog).queryByLabelText("Bağlı olduğu lider")).toBeNull();
    await user.type(
      within(dialog).getByLabelText("Haftalık mentorluk süresi (saat)"),
      "1,5",
    );
    expect(
      within(dialog).getByText(
        "Mentorluk süresi için önce görev günü sayısını seç.",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Kaydet" }),
    ).toBeDisabled();
    await user.selectOptions(
      within(dialog).getByLabelText("Haftalık görev günü"),
      "3 gün",
    );
    expect(
      within(dialog).getByPlaceholderText("Varsayılan: 6 sa"),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));

    expect(placeIskurIntern).toHaveBeenCalledWith("p1", "u-pool", {
      teamId: "t2",
      role: IskurTeamRole.Leader,
      leaderId: null,
      weeklyDays: 3,
      mentoringMinutes: 90,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("edits a member under another leader choice, or takes them out", async () => {
    const user = userEvent.setup();
    await renderView();

    await user.click(
      screen.getByRole("button", { name: "Burak Tan yerleşimini düzenle" }),
    );
    let dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByLabelText("Haftalık mentorluk süresi (saat)"),
    ).toHaveValue("0");
    await user.selectOptions(
      within(dialog).getByLabelText("Bağlı olduğu lider"),
      "Lider seçilmedi",
    );
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(placeIskurIntern).toHaveBeenCalledWith("p1", "u-member", {
      teamId: "t1",
      role: IskurTeamRole.Member,
      leaderId: null,
      weeklyDays: 2,
      mentoringMinutes: 0,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(
      screen.getByRole("button", { name: "Burak Tan yerleşimini düzenle" }),
    );
    dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Yerleştirmeyi kaldır" }),
    );
    expect(unplaceIskurIntern).toHaveBeenCalledWith("p1", "u-member");
  });

  it("adds and edits units and teams", async () => {
    const user = userEvent.setup();
    await renderView();

    await user.click(screen.getByRole("button", { name: "Birim ekle" }));
    let dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: "Kaydet" }),
    ).toBeDisabled();
    await user.type(
      within(dialog).getByLabelText("Ad"),
      "Etki ve Organizasyon",
    );
    await user.selectOptions(
      within(dialog).getByLabelText("Birim koordinatörü"),
      "Kaan Yurt",
    );
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(createIskurUnit).toHaveBeenCalledWith("p1", {
      name: "Etki ve Organizasyon",
      coordinatorId: "c2",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Düzenle" }));
    dialog = await screen.findByRole("dialog");
    await user.clear(within(dialog).getByLabelText("Ad"));
    await user.type(within(dialog).getByLabelText("Ad"), "Kreatif");
    await user.selectOptions(
      within(dialog).getByLabelText("Birim koordinatörü"),
      "Birim koordinatörü yok",
    );
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(updateIskurUnit).toHaveBeenCalledWith("p1", "unit1", {
      name: "Kreatif",
      coordinatorId: null,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Ekip ekle" }));
    dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Ad"), "Yeni Ekip");
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(createIskurTeam).toHaveBeenCalledWith("p1", "unit1", {
      name: "Yeni Ekip",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const media = screen.getByRole("region", {
      name: /^Medya ve Kreatif Üretim/,
    });
    await user.click(
      within(media).getByRole("button", { name: "Yeniden adlandır" }),
    );
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Ad")).toHaveValue(
      "Medya ve Kreatif Üretim",
    );
    await user.type(within(dialog).getByLabelText("Ad"), " 2");
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(updateIskurTeam).toHaveBeenCalledWith("p1", "t1", {
      name: "Medya ve Kreatif Üretim 2",
    });
  });

  it("gives a unit or one team a task of the week", async () => {
    vi.mocked(createIskurGroupTask).mockImplementation(async (_p, input) => ({
      weekStart: input.weekStart,
      editable: true,
      tasks: [],
    }));
    const user = userEvent.setup();
    await renderView();
    expect(
      await screen.findByRole("heading", { name: "Haftalık görevler" }),
    ).toBeVisible();

    const media = screen.getByRole("region", {
      name: /^Medya ve Kreatif Üretim/,
    });
    await user.click(
      within(media).getByRole("button", { name: "Haftalık görev ver" }),
    );
    let dialog = await screen.findByRole("dialog", {
      name: "Medya ve Kreatif Üretim için haftalık görev",
    });
    await user.type(
      within(dialog).getByRole("textbox", { name: "Görev" }),
      "Afiş",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Görevi ver" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(createIskurGroupTask).toHaveBeenLastCalledWith(
      "p1",
      expect.objectContaining({
        scope: IskurGroupTaskScope.Team,
        targetId: "t1",
        title: "Afiş",
      }),
    );

    // The unit's own button is the first one; each team has its own after it.
    const [unitButton] = screen.getAllByRole("button", {
      name: "Haftalık görev ver",
    });
    await user.click(unitButton!);
    dialog = await screen.findByRole("dialog", {
      name: "Kreatif ve Dijital Üretim için haftalık görev",
    });
    await user.type(
      within(dialog).getByRole("textbox", { name: "Görev" }),
      "Plan",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Görevi ver" }),
    );
    await waitFor(() =>
      expect(createIskurGroupTask).toHaveBeenLastCalledWith(
        "p1",
        expect.objectContaining({
          scope: IskurGroupTaskScope.Unit,
          targetId: "unit1",
        }),
      ),
    );
  });

  it("offers no task of the week where none can be given, as in an archived program", async () => {
    vi.mocked(getIskurGroupTasks).mockImplementation(async (_p, weekStart) => ({
      weekStart,
      editable: false,
      tasks: [],
    }));
    await renderView();
    expect(
      await screen.findByText("Bu haftaya görev verilmemiş."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Haftalık görev ver" }),
    ).not.toBeInTheDocument();
  });

  it("offers no task of the week while another week loads", async () => {
    const thisWeek = reportWeekStart(new Date());
    vi.mocked(getIskurGroupTasks).mockImplementation((_p, weekStart) =>
      weekStart === thisWeek
        ? Promise.resolve({ weekStart, editable: true, tasks: [] })
        : new Promise(() => {
            // Any other week never answers here.
          }),
    );
    const user = userEvent.setup();
    await renderView();
    const media = screen.getByRole("region", {
      name: /^Medya ve Kreatif Üretim/,
    });
    expect(
      await within(media).findByRole("button", { name: "Haftalık görev ver" }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Önceki hafta" }));
    expect(
      screen.queryByRole("button", { name: "Haftalık görev ver" }),
    ).not.toBeInTheDocument();
  });

  it("finalizes and deletes after a confirmation", async () => {
    const user = userEvent.setup();
    await renderView();

    await user.click(
      screen.getByRole("button", { name: "Tümünü kesinleştir" }),
    );
    let dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: "Tüm atamaları kesinleştir",
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/1 geçici atama kesinleşecek/),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Kesinleştir" }),
    );
    expect(finalizeIskurPlacements).toHaveBeenLastCalledWith("p1", {
      teamId: null,
      unitId: null,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(
      screen.getByRole("button", { name: "Birimi kesinleştir" }),
    );
    dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Kesinleştir" }),
    );
    expect(finalizeIskurPlacements).toHaveBeenLastCalledWith("p1", {
      teamId: null,
      unitId: "unit1",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const digital = screen.getByRole("region", {
      name: /^Dijital Dönüşüm ve Teknoloji/,
    });
    await user.click(
      within(digital).getByRole("button", { name: "Kesinleştir" }),
    );
    dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Kesinleştirilecek geçici atama yok."),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(within(digital).getByRole("button", { name: "Sil" }));
    dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Sil" }));
    expect(deleteIskurTeam).toHaveBeenCalledWith("p1", "t2");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Birimi sil" }));
    dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: "Kreatif ve Dijital Üretim birimini sil",
      }),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Sil" }));
    expect(deleteIskurUnit).toHaveBeenCalledWith("p1", "unit1");
  });

  it("announces the teams after a confirmation with the count and who has no leader", async () => {
    const user = userEvent.setup();
    const loaded = iskurWorkspace();
    loaded.units[0]!.teams[0]!.people = [
      iskurPlacement({
        announcement: {
          state: IskurAnnouncementState.TeamChanged,
          toldAt: "2026-11-29T10:00:00Z",
          mail: IskurAnnouncementMail.Failed,
        },
      }),
      iskurPlacement({
        userId: "u-member",
        fullName: "Burak Tan",
        role: IskurTeamRole.Member,
        leaderId: null,
      }),
      iskurPlacement({
        userId: "u-told",
        fullName: "Ceren Su",
        announcement: {
          state: IskurAnnouncementState.Told,
          toldAt: "2026-11-29T10:00:00Z",
          mail: IskurAnnouncementMail.Waiting,
        },
      }),
    ];
    vi.mocked(getIskurWorkspace).mockResolvedValue(loaded);
    vi.mocked(announceIskurTeams).mockResolvedValue(loaded);
    renderWithQueryClient(<IskurWorkspaceView programId="p1" />);

    expect(
      await screen.findByText(
        "2 öğrenciye ekibi duyurulmadı · 1 e-posta sırada · 1 e-posta gönderilemedi",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Yeni ekibi duyurulmadı")).toBeInTheDocument();
    expect(screen.getByText("Duyuruldu")).toBeInTheDocument();
    expect(screen.getByText("E-posta gönderilemedi")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ekipleri duyur" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(
      dialog.getByText(
        "2 öğrenciye ekibi ve lideri bildirim ve e-posta ile duyurulacak.",
      ),
    ).toBeInTheDocument();
    expect(dialog.getByText(/Ekibin değişti/)).toBeInTheDocument();
    expect(dialog.getByText("Burak Tan")).toBeInTheDocument();
    expect(announceIskurTeams).not.toHaveBeenCalled();

    await user.click(dialog.getByRole("button", { name: "Duyur" }));
    await waitFor(() =>
      expect(announceIskurTeams).toHaveBeenCalledWith("p1", {
        teamId: null,
        unitId: null,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("announces one unit or team, says when e-mail is off, and sends nothing when nobody waits", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurWorkspace).mockResolvedValue(
      iskurWorkspace({ mailOn: false }),
    );
    vi.mocked(announceIskurTeams).mockRejectedValue(new Error("olmadı"));
    renderWithQueryClient(<IskurWorkspaceView programId="p1" />);
    expect(await screen.findByText(/E-posta kapalı/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Birimi duyur" }));
    let dialog = within(screen.getByRole("dialog"));
    expect(
      dialog.getByText(/2 öğrenciye .* yalnızca bildirimle/),
    ).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Duyur" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("olmadı");
    expect(announceIskurTeams).toHaveBeenCalledWith("p1", {
      teamId: null,
      unitId: "unit1",
    });
    await user.click(dialog.getByRole("button", { name: "Vazgeç" }));

    await user.click(screen.getAllByRole("button", { name: "Duyur" })[1]!);
    dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText(/Duyurulacak kimse yok/)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Duyur" })).toBeDisabled();
  });

  it("offers the default structure to a program without units", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurWorkspace).mockResolvedValue(
      iskurWorkspace({ units: [], pool: [] }),
    );
    renderWithQueryClient(<IskurWorkspaceView programId="p1" />);

    const create = await screen.findByRole("button", {
      name: "Varsayılan yapıyı oluştur",
    });
    expect(
      screen.getByText("Programdaki herkes bir ekibe yerleştirildi."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Tümünü kesinleştir" }),
    ).toBeNull();
    await user.click(create);
    expect(createDefaultIskurStructure).toHaveBeenCalledWith("p1");
    expect(
      await screen.findByRole("heading", { name: "Kreatif ve Dijital Üretim" }),
    ).toBeInTheDocument();
  });

  it("shows a load failure and a refused change", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurWorkspace).mockRejectedValueOnce(
      new Error("İŞKUR ekipleri yüklenemedi."),
    );
    const first = renderWithQueryClient(<IskurWorkspaceView programId="p1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "İŞKUR ekipleri yüklenemedi.",
    );
    first.unmount();

    vi.mocked(placeIskurIntern).mockRejectedValue(
      new Error("Bu ekibin zaten üç lideri var."),
    );
    await renderView();
    await user.click(
      screen.getByRole("button", { name: "Deniz Arslan kişisini yerleştir" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByLabelText("Ekip lideri"));
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(
      await within(dialog).findByText("Bu ekibin zaten üç lideri var."),
    ).toBeInTheDocument();
  });

  it("places a third leader, renders the non-blocking warning, and offers all three leaders to members", async () => {
    const user = userEvent.setup();
    const [unit] = workspace.units;
    const [medya, dijital] = unit?.teams ?? [];
    if (!unit || !medya || !dijital) throw new Error("fixture has no teams");
    const secondLeader = iskurPlacement({
      userId: "u-leader2",
      fullName: "Ece Kurt",
      role: IskurTeamRole.Leader,
    });
    const thirdLeader = iskurPlacement({
      userId: "u-pool",
      fullName: "Deniz Arslan",
      role: IskurTeamRole.Leader,
    });
    const withTwoLeaders = iskurWorkspace({
      units: [
        {
          ...unit,
          teams: [
            { ...medya, people: [...medya.people, secondLeader] },
            dijital,
          ],
        },
      ],
    });
    const withThreeLeaders = iskurWorkspace({
      units: [
        {
          ...unit,
          teams: [
            {
              ...medya,
              people: [...medya.people, secondLeader, thirdLeader],
              warnings: [IskurWarning.TeamSize, IskurWarning.ExtraLeader],
            },
            dijital,
          ],
        },
      ],
      pool: [],
      counts: { interns: 4, placed: 4, finalized: 1, leaders: 3 },
    });
    vi.mocked(getIskurWorkspace).mockResolvedValue(withTwoLeaders);
    vi.mocked(placeIskurIntern).mockResolvedValueOnce(withThreeLeaders);

    await renderView();
    await user.click(
      screen.getByRole("button", { name: "Deniz Arslan kişisini yerleştir" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByLabelText("Ekip lideri"));
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(placeIskurIntern).toHaveBeenCalledWith("p1", "u-pool", {
      teamId: "t1",
      role: IskurTeamRole.Leader,
      leaderId: null,
      weeklyDays: null,
      mentoringMinutes: null,
    });

    const media = await screen.findByRole("region", {
      name: /^Medya ve Kreatif Üretim/,
    });
    expect(
      within(media).getByText("Ekipte 3 lider var (planlanan 2)"),
    ).toBeInTheDocument();

    // Opening a member's placement dialog lists all three leaders.
    await user.click(
      screen.getByRole("button", { name: "Burak Tan yerleşimini düzenle" }),
    );
    const editDialog = await screen.findByRole("dialog");
    const leaderSelect =
      within(editDialog).getByLabelText("Bağlı olduğu lider");
    for (const leaderName of ["Ayşe Yıldız", "Ece Kurt", "Deniz Arslan"]) {
      expect(
        within(leaderSelect).getByRole("option", { name: leaderName }),
      ).toBeInTheDocument();
    }
  });

  it("renders the third-leader warning in English", async () => {
    const [unit] = workspace.units;
    const [medya, dijital] = unit?.teams ?? [];
    if (!unit || !medya || !dijital) throw new Error("fixture has no teams");
    vi.mocked(getIskurWorkspace).mockResolvedValue(
      iskurWorkspace({
        units: [
          {
            ...unit,
            teams: [
              {
                ...medya,
                warnings: [IskurWarning.TeamSize, IskurWarning.ExtraLeader],
              },
              dijital,
            ],
          },
        ],
      }),
    );
    renderWithQueryClient(
      <InLocale locale="en">
        <IskurWorkspaceView programId="p1" />
      </InLocale>,
    );
    const media = await screen.findByRole("region", {
      name: /^Medya ve Kreatif Üretim/,
    });
    expect(
      within(media).getByText("Team has 3 leaders (2 planned)"),
    ).toBeInTheDocument();
  });

  it("pre-fills a new placement with the intern's work days and shows their preferences", async () => {
    vi.mocked(getIskurApplications).mockResolvedValue(denizSent());
    const user = userEvent.setup();
    await renderView();
    await screen.findByText("Yerleştirme formları: 1 gönderildi · 2 taslak");

    await user.click(
      screen.getByRole("button", { name: "Deniz Arslan kişisini yerleştir" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByLabelText("Haftalık görev günü"),
    ).toHaveDisplayValue("3 gün");
    const panel = within(dialog).getByRole("region", { name: "Tercihler" });
    expect(
      within(panel).getByText(/Kreatif ve Dijital Üretim/),
    ).toBeInTheDocument();
    expect(
      within(panel).getByText(/Fikir üreten · Uygulayan/),
    ).toBeInTheDocument();
    expect(within(panel).getByText(/Görsel tasarım: İyi/)).toBeInTheDocument();
    expect(within(panel).getByText("Lider olmak istiyor")).toBeInTheDocument();
    expect(within(panel).getByText("Çatışma")).toBeInTheDocument();
    vi.mocked(downloadIskurApplicationDocument).mockReturnValueOnce(
      new Promise<void>(() => {}),
    );
    await userEvent.click(within(panel).getByRole("button", { name: "CV aç" }));
    await waitFor(() =>
      expect(downloadIskurApplicationDocument).toHaveBeenCalledWith(
        "p1",
        "u-pool",
        "CV",
        expect.any(String),
      ),
    );
    expect(
      within(panel).getByRole("button", { name: "CV aç" }),
    ).toHaveAttribute("aria-busy", "true");
    expect(within(panel).getByText("Transkript yok")).toBeInTheDocument();
  });

  it("says when someone has not sent the form yet", async () => {
    const user = userEvent.setup();
    await renderView();
    await user.click(
      screen.getByRole("button", { name: "Deniz Arslan kişisini yerleştir" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Bu kişi yerleştirme formunu henüz göndermedi."),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Ekip")).toHaveDisplayValue(
      "Medya ve Kreatif Üretim",
    );
    expect(within(dialog).getByLabelText("Üye")).toBeChecked();
    expect(
      within(dialog).getByLabelText("Haftalık görev günü"),
    ).toHaveDisplayValue("Henüz bilinmiyor");
    expect(
      within(dialog).queryByText(/Başvurudan|Başvuruya göre/),
    ).not.toBeInTheDocument();
  });

  it("starts a new placement from the intern's form: leader wish, days and a team in their unit", async () => {
    const sent = denizSent();
    const [form] = sent.applications;
    if (!form) throw new Error("fixture has no application");
    vi.mocked(getIskurApplications).mockResolvedValue({
      ...sent,
      applications: [{ ...form, unitIds: ["unit1"] }],
    });
    // Medya already has its two leaders, so a would-be leader is suggested Dijital.
    const [unit] = workspace.units;
    const [medya, dijital] = unit?.teams ?? [];
    if (!unit || !medya || !dijital) throw new Error("fixture has no teams");
    vi.mocked(getIskurWorkspace).mockResolvedValue({
      ...workspace,
      units: [
        {
          ...unit,
          teams: [
            {
              ...medya,
              people: [
                ...medya.people,
                iskurPlacement({ userId: "u-leader2", fullName: "Ece Kurt" }),
              ],
            },
            dijital,
          ],
        },
      ],
    });
    const user = userEvent.setup();
    await renderView();
    await screen.findByText("Yerleştirme formları: 1 gönderildi · 2 taslak");

    await user.click(
      screen.getByRole("button", { name: "Deniz Arslan kişisini yerleştir" }),
    );
    const dialog = await screen.findByRole("dialog");
    const team = within(dialog).getByLabelText("Ekip");
    expect(team).toHaveDisplayValue("Dijital Dönüşüm ve Teknoloji");
    expect(team).toHaveAccessibleDescription("Başvuruya göre önerildi");
    expect(within(dialog).getByLabelText("Ekip lideri")).toBeChecked();
    expect(
      within(dialog).getByRole("group", { name: "Ekipteki rolü" }),
    ).toHaveAccessibleDescription("Başvurudan dolduruldu");
    expect(
      within(dialog).getByLabelText("Haftalık görev günü"),
    ).toHaveAccessibleDescription("Başvurudan dolduruldu");

    await user.click(within(dialog).getByLabelText("Üye"));
    await user.selectOptions(team, "Medya ve Kreatif Üretim");
    expect(
      within(dialog).queryByText("Başvuruya göre önerildi"),
    ).not.toBeInTheDocument();
    expect(within(dialog).getAllByText("Başvurudan dolduruldu")).toHaveLength(
      1,
    );
    await user.click(within(dialog).getByRole("button", { name: "Kaydet" }));
    expect(placeIskurIntern).toHaveBeenCalledWith("p1", "u-pool", {
      teamId: "t1",
      role: IskurTeamRole.Member,
      leaderId: null,
      weeklyDays: 3,
      mentoringMinutes: null,
    });
  });

  it("keeps a saved placement's values over the intern's form", async () => {
    const sent = denizSent();
    const [form] = sent.applications;
    if (!form) throw new Error("fixture has no application");
    vi.mocked(getIskurApplications).mockResolvedValue({
      ...sent,
      applications: [
        {
          ...form,
          userId: "u-member",
          fullName: "Burak Tan",
          unitIds: ["unit1"],
        },
      ],
    });
    const user = userEvent.setup();
    await renderView();
    await screen.findByText("Yerleştirme formları: 1 gönderildi · 2 taslak");

    await user.click(
      screen.getByRole("button", { name: "Burak Tan yerleşimini düzenle" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Üye")).toBeChecked();
    expect(
      within(dialog).getByLabelText("Haftalık görev günü"),
    ).toHaveDisplayValue("2 gün");
    expect(
      within(dialog).queryByText(/Başvurudan|Başvuruya göre/),
    ).not.toBeInTheDocument();
  });

  it("moves an intern who asked to change team with the placement dialog (handbook p.18)", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurTeamChanges).mockResolvedValueOnce({
      programId: "p1",
      requests: [
        iskurTeamChange({ userId: "u-member", fullName: "Burak Tan" }),
      ],
    });
    await renderView();
    const card = await screen.findByRole("region", {
      name: "Ekip değişikliği talepleri",
    });
    expect(
      within(card).getByText(
        "“Dijital Dönüşüm ekibindeki işler bana daha uygun.”",
      ),
    ).toBeInTheDocument();
    await user.click(
      within(card).getByRole("button", { name: "Burak Tan kişisini taşı" }),
    );
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("edits a unit's skills one per line", async () => {
    vi.mocked(replaceIskurUnitSkills).mockResolvedValue(noForms);
    const user = userEvent.setup();
    await renderView();
    const card =
      (
        await screen.findByRole("heading", { name: "Birim yetkinlikleri" })
      ).closest("section") ?? document.body;
    const editButtons = within(card).getAllByRole("button", {
      name: "Yetkinlikleri düzenle",
    });
    const first = editButtons[0];
    if (!first) throw new Error("no editor");
    await user.click(first);
    const editor = within(card).getByLabelText(
      "Kreatif ve Dijital Üretim yetkinlikleri",
    );
    expect(editor).toHaveValue("Görsel tasarım\nVideo ve fotoğraf");
    await user.clear(editor);
    await user.type(
      editor,
      "Görsel tasarım{Enter}{Enter}görsel tasarım{Enter}Web ve UX",
    );
    await user.click(within(card).getByRole("button", { name: "Kaydet" }));
    expect(replaceIskurUnitSkills).toHaveBeenCalledWith("p1", KREATIF, [
      "Görsel tasarım",
      "Web ve UX",
    ]);
  });
});
