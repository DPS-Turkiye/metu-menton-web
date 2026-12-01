import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerReportsView } from "@/components/coordinator/peer-reports-view";
import type { IskurWorkspace } from "@/interfaces/iskur-workspace";
import type { PeerReviewQueueItem } from "@/interfaces/peer-report-review";
import { PeerReportStatus } from "@/interfaces/peer-reports";
import { ClientApiError } from "@/lib/client/api";
import { getIskurWorkspace } from "@/lib/client/iskur-workspace";
import { getPeerReviewQueue } from "@/lib/client/peer-report-review";
import { iskurWorkspace } from "@test/fixtures/iskur-workspace";
import {
  REVIEW_PROGRAM,
  reviewQueueItem,
} from "@test/fixtures/peer-report-review";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("next/navigation", () => ({
  usePathname: () => "/coordinator/programs/p1/peer-reports",
}));
vi.mock("@/components/coordinator/program-detail-frame", async () => {
  const { ProgramFeature, ProgramType } = await import("@/interfaces/program");
  const { coordinatorProgram, coordinatorProgramDetail } =
    await import("@test/fixtures/coordinator-programs");
  const features = [ProgramFeature.PeerMentoring, ProgramFeature.Iskur];
  const detail = coordinatorProgramDetail({
    program: coordinatorProgram({
      type: ProgramType.Semester,
      features,
      myFeatures: features,
    }),
  });
  return {
    ProgramDetailFrame: ({
      children,
    }: {
      children: (value: typeof detail) => ReactNode;
    }) => <>{children(detail)}</>,
  };
});
vi.mock("@/lib/client/peer-report-review", () => ({
  getPeerReviewQueue: vi.fn(),
  getPeerWeeklyReport: vi.fn(),
  approvePeerWeeklyReport: vi.fn(),
  requestPeerWeeklyRevision: vi.fn(),
}));
vi.mock("@/lib/client/iskur-workspace", () => ({
  getIskurWorkspace: vi.fn(),
}));

const WAITING = reviewQueueItem();
const APPROVED = reviewQueueItem({
  id: "w-approved",
  day: "2026-11-02",
  submittedAt: "2026-11-09T18:00:00Z",
  status: PeerReportStatus.Approved,
});
const SENT_BACK = reviewQueueItem({
  id: "w-back",
  mentorId: "u-outside",
  mentorName: "Elif Kaya",
  status: PeerReportStatus.RevisionRequested,
  submittedAt: "2026-11-15T15:00:00Z",
});

/** The backend lists one status per call, as `PeerReportReviewService.queue` does. */
function serve(items: PeerReviewQueueItem[]) {
  vi.mocked(getPeerReviewQueue).mockImplementation((_program, status) =>
    Promise.resolve(items.filter((item) => item.status === status)),
  );
}

beforeEach(() => {
  vi.mocked(getPeerReviewQueue).mockReset();
  serve([WAITING, APPROVED, SENT_BACK]);
  vi.mocked(getIskurWorkspace).mockReset().mockResolvedValue(iskurWorkspace());
});

describe("PeerReportsView", () => {
  it("asks for each status and groups the weeks by İŞKUR unit, unit-less mentors last", async () => {
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);

    const unit = await screen.findByRole("region", {
      name: "Kreatif ve Dijital Üretim",
    });
    for (const status of [
      PeerReportStatus.InReview,
      PeerReportStatus.Approved,
      PeerReportStatus.RevisionRequested,
    ]) {
      expect(getPeerReviewQueue).toHaveBeenCalledWith(REVIEW_PROGRAM, status);
    }
    expect(screen.getByText("1 haftalık özet karar bekliyor")).toBeVisible();
    // The link's name is its own text, so the status reaches a screen reader too.
    const waiting = within(unit).getByRole("link", {
      name: /Ayşe Yıldız · Haftalık özet.*İncelemede/,
    });
    expect(waiting).toHaveAttribute(
      "href",
      `/coordinator/programs/${REVIEW_PROGRAM}/peer-reports/weekly/${WAITING.id}`,
    );
    // "İncelemede" is the default chip, so the approved week waits behind "Tümü".
    expect(within(unit).getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("region", { name: "Birimi yok" })).toBeNull();
  });

  it("filters by status and by unit, and leaves a week sent back without a link", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);
    await screen.findByRole("region", { name: "Kreatif ve Dijital Üretim" });

    await user.click(screen.getByRole("button", { name: "Onaylandı" }));
    expect(screen.getByRole("button", { name: "Onaylandı" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("link", { name: /Ayşe Yıldız.*Onaylandı/ }),
    ).toHaveAttribute(
      "href",
      `/coordinator/programs/${REVIEW_PROGRAM}/peer-reports/weekly/${APPROVED.id}`,
    );

    await user.click(screen.getByRole("button", { name: "Revizyon istendi" }));
    const noUnit = screen.getByRole("region", { name: "Birimi yok" });
    expect(within(noUnit).getByText(/Elif Kaya/)).toBeVisible();
    expect(
      within(noUnit).getByText(
        "Mentorda düzeltiliyor; yeniden gönderince açılır.",
      ),
    ).toBeVisible();
    expect(within(noUnit).queryByRole("link")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Tümü" }));
    await user.selectOptions(screen.getByLabelText("Birim"), "unit1");
    expect(screen.queryByRole("region", { name: "Birimi yok" })).toBeNull();
    expect(screen.getAllByRole("link", { name: /Ayşe Yıldız/ })).toHaveLength(
      2,
    );
  });

  it("keeps the filters when nothing waits but weeks were decided", async () => {
    serve([APPROVED]);
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);

    expect(
      await screen.findByText("Karar bekleyen haftalık özet yok"),
    ).toBeVisible();
    expect(screen.getByText("Bu filtreye uyan rapor yok.")).toBeVisible();
    expect(screen.queryByText("Henüz gönderilmiş rapor yok.")).toBeNull();
    expect(screen.getByRole("button", { name: "Onaylandı" })).toBeVisible();
  });

  it("waits for the units instead of listing every week under no unit first", async () => {
    let placeUnits = (_value: IskurWorkspace) => {};
    vi.mocked(getIskurWorkspace).mockReturnValue(
      new Promise((resolve) => {
        placeUnits = resolve;
      }),
    );
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);

    expect(await screen.findByText("Raporlar yükleniyor…")).toBeVisible();
    await waitFor(() => expect(getPeerReviewQueue).toHaveBeenCalledTimes(3));
    expect(screen.queryByRole("region", { name: "Birimi yok" })).toBeNull();

    placeUnits(iskurWorkspace());
    expect(
      await screen.findByRole("region", { name: "Kreatif ve Dijital Üretim" }),
    ).toBeVisible();
  });

  it("lists every week without units when the İŞKUR workspace can't be read", async () => {
    vi.mocked(getIskurWorkspace).mockRejectedValue(
      new ClientApiError("Forbidden", 403),
    );
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);

    expect(
      await screen.findByText(
        "Birim bilgisi yüklenemedi; raporlar birimsiz listeleniyor.",
      ),
    ).toBeVisible();
    const noUnit = screen.getByRole("region", { name: "Birimi yok" });
    expect(within(noUnit).getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByLabelText("Birim")).toBeNull();
  });

  it("says when nothing was sent, and offers a retry when the list fails", async () => {
    serve([]);
    const { unmount } = renderWithQueryClient(
      <PeerReportsView programId={REVIEW_PROGRAM} />,
    );
    expect(
      await screen.findByText("Henüz gönderilmiş rapor yok."),
    ).toBeVisible();
    unmount();

    vi.mocked(getPeerReviewQueue).mockRejectedValue(
      new ClientApiError("Down", 500),
    );
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);
    expect(await screen.findByText("Raporlar yüklenemedi.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeVisible();
  });

  it("links to the program's numbers", async () => {
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);
    expect(
      await screen.findByRole("link", { name: "Program sayıları" }),
    ).toHaveAttribute("href", `/coordinator/programs/${REVIEW_PROGRAM}/report`);
  });
});
