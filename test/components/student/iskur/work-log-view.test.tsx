import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurWorkLogView } from "@/components/student/iskur/work-log-view";
import {
  IskurReportFrequency,
  IskurWeekDecision,
  IskurWeekStatus,
} from "@/interfaces/iskur-weeks";
import { ClientApiError } from "@/lib/client/api";
import {
  getIskurWeek,
  saveIskurWeekEntries,
  submitIskurDay,
  submitIskurWeek,
} from "@/lib/client/iskur-weeks";
import {
  createIskurWeek,
  createIskurWeekHistory,
  createIskurWorkDay,
} from "@test/fixtures/iskur-weeks";
import { renderWithQueryClient } from "@test/test-utils";

let search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-17");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/student/work-log",
  useSearchParams: () => search,
}));
vi.mock("@/lib/client/iskur-weeks", () => ({
  addIskurSupportEntry: vi.fn(),
  getIskurWeek: vi.fn(),
  objectToIskurDay: vi.fn(),
  objectToIskurWeek: vi.fn(),
  saveIskurWeekEntries: vi.fn(),
  submitIskurDay: vi.fn(),
  submitIskurWeek: vi.fn(),
}));

describe("IskurWorkLogView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-17");
    vi.mocked(getIskurWeek).mockResolvedValue(createIskurWeek());
  });

  it("edits a day's lines and saves the draft", async () => {
    const user = userEvent.setup();
    vi.mocked(saveIskurWeekEntries).mockResolvedValue(createIskurWeek());
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Çalışma kaydı" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Günlük raporu aç →" }),
    ).toHaveAttribute("href", expect.stringContaining("day=2026-11-17"));
    expect(
      screen.getByDisplayValue("Sponsor listesi: 10 firma"),
    ).toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Taslak olarak kaydet" });
    expect(save).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Ekle" }));
    const title = screen.getAllByRole("textbox", { name: "Başlık" }).at(-1);
    const minutes = screen
      .getAllByRole("textbox", { name: "Süre (dk)" })
      .at(-1);
    if (!title || !minutes) throw new Error("the new line is missing");
    await user.type(title, "Ekip toplantısı");
    await user.type(minutes, "60");
    expect(save).toBeEnabled();
    await user.click(save);
    await waitFor(() => expect(saveIskurWeekEntries).toHaveBeenCalledTimes(1));
  });

  it("shows the day's mentoring time apart from its lines, and the week's next to the team's", async () => {
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText("Bu günün mentorluk süresi: 2 sa 40 dk"),
    ).toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Günün özeti" });
    expect(
      within(summary).getByText("Ekip ve destek satırları: 3 sa"),
    ).toBeInTheDocument();
    expect(
      within(summary).getByRole("progressbar", {
        name: "Bu hafta · Akran Mentörlüğü",
      }),
    ).toHaveAttribute("aria-valuetext", "2 sa 40 dk / 6 sa");
  });

  it("shows the week's summary, keeps the mentoring contents out, and sends the week", async () => {
    const user = userEvent.setup();
    search = new URLSearchParams("view=weekly&week=2026-11-16");
    vi.mocked(submitIskurWeek).mockResolvedValue(
      createIskurWeek({
        status: IskurWeekStatus.Submitted,
        editable: false,
        canSubmit: false,
      }),
    );
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByRole("heading", { name: "Haftanın özeti" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Toplam kayıtlı süre: 5 sa 40 dk / 22 sa 30 dk"),
    ).toBeInTheDocument();
    const mentoring = screen.getByRole("region", {
      name: "Akran Mentörlüğü ayrıntısı",
    });
    expect(within(mentoring).getByText("1 / 2")).toBeInTheDocument();
    expect(
      within(mentoring).getByText(/görüşme içeriklerini görmez/),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: "Haftalık kaydı ekip liderine gönder",
      }),
    );
    await waitFor(() =>
      expect(submitIskurWeek).toHaveBeenCalledWith("2026-11-16"),
    );
  });

  it("shows the leader's reason and the objection box after a revision", async () => {
    search = new URLSearchParams("view=weekly&week=2026-11-16");
    vi.mocked(getIskurWeek).mockResolvedValue(
      createIskurWeek({
        status: IskurWeekStatus.RevisionRequested,
        decision: {
          decision: IskurWeekDecision.Revision,
          reason: "Çıktı bağlantısı eksik",
          timeMatchesWork: true,
          effortDocumented: true,
          outputsSufficient: false,
          decidedAt: "2026-11-21T10:00:00Z",
          decidedBy: { userId: "leader-1", fullName: "Zeynep Kaya" },
        },
      }),
    );
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText("Çıktı bağlantısı eksik"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Karara itiraz et" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Düzeltilmiş kaydı yeniden gönder" }),
    ).toBeInTheDocument();
  });

  it("shows the intern the week's history on the weekly summary", async () => {
    search = new URLSearchParams("view=weekly&week=2026-11-16");
    vi.mocked(getIskurWeek).mockResolvedValue(
      createIskurWeek({
        status: IskurWeekStatus.Approved,
        history: createIskurWeekHistory(),
      }),
    );
    renderWithQueryClient(<IskurWorkLogView />);

    const history = await screen.findByRole("region", {
      name: "Hafta geçmişi",
    });
    expect(within(history).getAllByRole("listitem")).toHaveLength(5);
    expect(
      within(history).getByText("Çıktı bağlantısı eksik"),
    ).toBeInTheDocument();
  });

  it("offers every day of the week, so a weekend worker can log Saturday", async () => {
    vi.useFakeTimers({
      now: new Date("2026-11-21T09:00:00Z"),
      toFake: ["Date"],
    });
    try {
      search = new URLSearchParams("view=daily&week=2026-11-16");
      renderWithQueryClient(<IskurWorkLogView />);
      const days = await screen.findByRole("list", {
        name: "Haftanın günleri",
      });
      expect(within(days).getAllByRole("listitem")).toHaveLength(7);
      const saturday = within(days).getByRole("button", { name: /Bugün/ });
      expect(saturday).toHaveTextContent("21 Kasım");
      expect(saturday).toHaveAttribute("aria-current", "date");
      expect(screen.getByRole("button", { name: "Ekle" })).toBeEnabled();
      // The mentoring report has no weekend days.
      expect(
        screen.queryByRole("link", { name: "Günlük raporu aç →" }),
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("says when the intern is not placed", async () => {
    vi.mocked(getIskurWeek).mockRejectedValue(new ClientApiError("x", 404));
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText("Henüz bir ekibe yerleştirilmedin"),
    ).toBeInTheDocument();
  });
});

describe("IskurWorkLogView where days are sent", () => {
  const SEND_WEEK = "Haftalık kaydı ekip liderine gönder";

  beforeEach(() => {
    vi.clearAllMocks();
    search = new URLSearchParams("view=daily&week=2026-11-16&day=2026-11-17");
  });

  it("sends the selected day and explains how the program works", async () => {
    const user = userEvent.setup();
    const week = createIskurWeek({
      frequency: IskurReportFrequency.Daily,
      canSubmit: false,
      days: [createIskurWorkDay({ missed: true })],
    });
    vi.mocked(getIskurWeek).mockResolvedValue(week);
    vi.mocked(submitIskurDay).mockResolvedValue({
      ...week,
      days: [
        createIskurWorkDay({
          status: IskurWeekStatus.Submitted,
          editable: false,
          canSubmit: false,
        }),
      ],
    });
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText(/Her gün ayrı gönderilir ve ayrı onaylanır/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/her gün ayrı değerlendirmeye gider/),
    ).toBeInTheDocument();
    // The week is never sent, so its "Taslak" would mislead.
    expect(screen.queryByText("Taslak")).not.toBeInTheDocument();
    const days = screen.getByRole("list", { name: "Haftanın günleri" });
    expect(within(days).getByText("Gönderilmedi")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Bu günü gönder" }));
    expect(
      await screen.findByText("Değerlendirme bekleniyor."),
    ).toBeInTheDocument();
    expect(submitIskurDay).toHaveBeenCalledWith("2026-11-16", "2026-11-17");
    expect(within(days).getByText("Onay bekliyor")).toBeInTheDocument();
    expect(
      screen.getByText("Bu gün gönderildi; değiştirilemez."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/mentorluk süresi de değiştirilemez/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Taslak olarak kaydet" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Başlık" })).toHaveAttribute(
      "readonly",
    );
  });

  it("holds the day's lines still while the day is being sent", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurWeek).mockResolvedValue(
      createIskurWeek({
        frequency: IskurReportFrequency.Daily,
        canSubmit: false,
        days: [createIskurWorkDay()],
      }),
    );
    vi.mocked(submitIskurDay).mockReturnValue(
      new Promise(() => {
        // Never answers, so the send stays on its way.
      }),
    );
    renderWithQueryClient(<IskurWorkLogView />);
    const send = await screen.findByRole("button", { name: "Bu günü gönder" });
    const add = screen.getByRole("button", { name: "Ekle" });
    const remove = () => screen.getByRole("button", { name: /satırını sil/ });
    expect(add).toBeEnabled();
    expect(remove()).toBeEnabled();
    await user.click(send);
    expect(add).toBeDisabled();
    expect(remove()).toBeDisabled();
  });

  it("says there is nothing to send on a day without work, or to save first", async () => {
    const user = userEvent.setup();
    vi.mocked(getIskurWeek).mockResolvedValue(
      createIskurWeek({ frequency: IskurReportFrequency.Both, entries: [] }),
    );
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText(/Yalnızca çalışma olan günler gönderilir/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ekle" }));
    expect(
      screen.getByText("Önce değişikliklerini kaydet."),
    ).toBeInTheDocument();
  });

  it("lists the days and the approved time instead of sending a daily program's week", async () => {
    search = new URLSearchParams("view=weekly&week=2026-11-16");
    vi.mocked(getIskurWeek).mockResolvedValue(
      createIskurWeek({
        frequency: IskurReportFrequency.Daily,
        canSubmit: false,
        approvedTotals: { teamMinutes: 60, mentoringMinutes: 30 },
        days: [
          createIskurWorkDay({
            status: IskurWeekStatus.RevisionRequested,
            decision: {
              decision: IskurWeekDecision.Revision,
              reason: "Çıktı eksik",
              timeMatchesWork: true,
              effortDocumented: false,
              outputsSufficient: false,
              decidedAt: "2026-11-18T10:00:00Z",
              decidedBy: { userId: "leader-1", fullName: "Zeynep Kaya" },
            },
          }),
        ],
      }),
    );
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText("Onaylanan süre: 1 sa 30 dk"),
    ).toBeInTheDocument();
    const days = screen.getByRole("region", { name: "Günler" });
    expect(within(days).getByText("Revizyon istendi")).toBeInTheDocument();
    expect(within(days).getByText("Çıktı eksik")).toBeInTheDocument();
    expect(within(days).getByRole("link")).toHaveAttribute(
      "href",
      "/student/work-log?view=daily&week=2026-11-16&day=2026-11-17",
    );
    expect(
      screen.queryByRole("button", { name: SEND_WEEK }),
    ).not.toBeInTheDocument();
  });

  it("keeps a sent day open and the week to send when both are sent", async () => {
    const week = createIskurWeek({
      frequency: IskurReportFrequency.Both,
      days: [
        createIskurWorkDay({
          status: IskurWeekStatus.Submitted,
          canSubmit: false,
        }),
      ],
    });
    vi.mocked(getIskurWeek).mockResolvedValue(week);
    const { unmount } = renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText(/Hafta gönderilene kadar düzeltebilirsin/),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Başlık" })).not.toHaveAttribute(
      "readonly",
    );
    unmount();

    search = new URLSearchParams("view=weekly&week=2026-11-16");
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByRole("button", { name: SEND_WEEK }),
    ).toBeEnabled();
    const days = screen.getByRole("region", { name: "Günler" });
    expect(within(days).getByText("Gönderildi")).toBeInTheDocument();
  });

  it("announces a change that starts next Monday", async () => {
    vi.mocked(getIskurWeek).mockResolvedValue(
      createIskurWeek({
        upcomingFrequency: {
          frequency: IskurReportFrequency.Both,
          from: "2026-11-23",
        },
      }),
    );
    renderWithQueryClient(<IskurWorkLogView />);
    expect(
      await screen.findByText(
        "Pzt · 23 Kasım gününden itibaren hem günler hem hafta gönderilecek.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Günü gönder" }),
    ).not.toBeInTheDocument();
  });
});
