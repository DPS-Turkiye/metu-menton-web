import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramPeerSessionDialog } from "@/components/coordinator/program-peer-session-dialog";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import {
  PeerSessionReportState,
  PeerSessionState,
  type ProgramPeerSessionDetail,
  type ProgramPeerSessionRow,
} from "@/interfaces/program-report";
import { getProgramPeerSession } from "@/lib/client/program-report";
import { renderWithQueryClient } from "@test/test-utils";

const pathname = vi.hoisted(() => ({
  current: "/coordinator/programs/p1/report",
}));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));
vi.mock("@/lib/client/program-report", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/program-report")>()),
  getProgramPeerSession: vi.fn(),
}));

function row(
  overrides: Partial<ProgramPeerSessionRow> = {},
): ProgramPeerSessionRow {
  return {
    meetingId: "meeting-1",
    scheduledAt: "2026-12-10T08:30:00Z",
    durationMinutes: 45,
    format: PeerMeetingFormat.Online,
    category: PeerTopicCategory.CareerInternship,
    mentor: { id: "mentor-1", name: "Mert Demir" },
    mentee: { id: "mentee-1", name: "Ayşe Yıldız" },
    state: PeerSessionState.Held,
    rating: 4.5,
    ...overrides,
  };
}

function detail(
  report: PeerSessionReportState,
  reportId: string | null = null,
  session = row(),
): ProgramPeerSessionDetail {
  return { session, report, reportId };
}

function show(shown = row(), onClose = vi.fn(), search = "") {
  renderWithQueryClient(
    <ProgramPeerSessionDialog
      programId="p1"
      row={shown}
      search={search}
      onClose={onClose}
    />,
  );
  return onClose;
}

beforeEach(() => {
  pathname.current = "/coordinator/programs/p1/report";
  vi.mocked(getProgramPeerSession).mockReset();
});

describe("ProgramPeerSessionDialog", () => {
  it("shows everything the row shows and links the report once it can be read", async () => {
    vi.mocked(getProgramPeerSession).mockResolvedValue(
      detail(PeerSessionReportState.Readable, "report-1"),
    );
    show();

    const dialog = screen.getByRole("dialog", { name: "Görüşme ayrıntısı" });
    expect(dialog).toHaveTextContent("Mert Demir");
    expect(dialog).toHaveTextContent("Ayşe Yıldız");
    expect(dialog).toHaveTextContent("Kariyer ve Staj");
    expect(dialog).toHaveTextContent("Çevrim içi");
    expect(dialog).toHaveTextContent("45 dk");
    expect(dialog).toHaveTextContent("Yapıldı");
    expect(dialog).toHaveTextContent("4,5");
    expect(
      await screen.findByRole("link", { name: "Görüşme raporunu aç" }),
    ).toHaveAttribute(
      "href",
      "/coordinator/programs/p1/peer-reports/meetings/report-1",
    );
    expect(getProgramPeerSession).toHaveBeenCalledWith("p1", "meeting-1");
  });

  it("carries Görüşmeler's filters to the report, so its way back shows the same rows", async () => {
    vi.mocked(getProgramPeerSession).mockResolvedValue(
      detail(PeerSessionReportState.Readable, "report-1"),
    );
    show(row(), vi.fn(), "from=2026-11-01&to=2026-11-30&page=2");

    expect(
      await screen.findByRole("link", { name: "Görüşme raporunu aç" }),
    ).toHaveAttribute(
      "href",
      "/coordinator/programs/p1/peer-reports/meetings/report-1?from=2026-11-01&to=2026-11-30&page=2",
    );
  });

  it("says it failed rather than anything else when a readable report comes without its id", async () => {
    vi.mocked(getProgramPeerSession).mockResolvedValue(
      detail(PeerSessionReportState.Readable, null),
    );
    show();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Görüşmenin rapor durumu yüklenemedi.",
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Okunacak bir rapor henüz yok."),
    ).not.toBeInTheDocument();
  });

  it("opens the admin's own report page from the admin screens", async () => {
    pathname.current = "/admin/programs/p1/report";
    vi.mocked(getProgramPeerSession).mockResolvedValue(
      detail(PeerSessionReportState.Readable, "report-1"),
    );
    show();

    expect(
      await screen.findByRole("link", { name: "Görüşme raporunu aç" }),
    ).toHaveAttribute(
      "href",
      "/admin/programs/p1/peer-reports/meetings/report-1",
    );
  });

  it("says plainly that there is no rating, category or format instead of filling one in", async () => {
    vi.mocked(getProgramPeerSession).mockResolvedValue(
      detail(PeerSessionReportState.NotSent),
    );
    show(row({ rating: null, category: null, format: null, mentor: null }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Henüz puanlanmadı");
    expect(dialog).toHaveTextContent("Kategori seçilmedi");
    expect(dialog).toHaveTextContent("Biçim belirtilmedi");
    expect(dialog).toHaveTextContent("Silinmiş hesap");
    expect(
      await screen.findByText("Okunacak bir rapor henüz yok."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it.each([
    [
      PeerSessionReportState.WithWeeklySummary,
      "Rapor gönderildi; mentor o haftanın özetini gönderince buradan okuyabilirsin.",
    ],
    [
      PeerSessionReportState.OutsideProgram,
      "Rapor gönderildi, ancak bu programın raporu olarak kaydedilmedi; buradan açılamaz.",
    ],
    [
      PeerSessionReportState.NotExpected,
      "Bu görüşme için rapor beklenmiyor: iptal edildi, gerçekleşmedi ya da henüz başlamadı.",
    ],
    [
      PeerSessionReportState.OwnReport,
      "Bu görüşmenin mentoru sensin; kendi raporun burada açılmaz.",
    ],
  ])("says why a %s report can't be opened", async (state, text) => {
    vi.mocked(getProgramPeerSession).mockResolvedValue(detail(state));
    show();

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows the backend's fresh row over the one the list had", async () => {
    vi.mocked(getProgramPeerSession).mockResolvedValue(
      detail(
        PeerSessionReportState.NotSent,
        null,
        row({ rating: 3, state: PeerSessionState.Held }),
      ),
    );
    show(row({ rating: null }));

    expect(await screen.findByText("3")).toBeInTheDocument();
    expect(screen.queryByText("Henüz puanlanmadı")).not.toBeInTheDocument();
  });

  it("keeps the row when the report state fails, and tries again", async () => {
    const user = userEvent.setup();
    vi.mocked(getProgramPeerSession)
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce(detail(PeerSessionReportState.NotSent));
    show();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Görüşmenin rapor durumu yüklenemedi.",
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("Mert Demir");
    await user.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(
      await screen.findByText("Okunacak bir rapor henüz yok."),
    ).toBeInTheDocument();
  });

  it("closes from its button and with Escape", async () => {
    const user = userEvent.setup();
    vi.mocked(getProgramPeerSession).mockResolvedValue(
      detail(PeerSessionReportState.NotSent),
    );
    const onClose = show();

    await user.click(screen.getByRole("button", { name: "Kapat" }));
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
