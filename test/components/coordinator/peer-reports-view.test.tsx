import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerReportsView } from "@/components/coordinator/peer-reports-view";
import { PeerReportKind } from "@/interfaces/peer-report-review";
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
  getPeerReviewedReport: vi.fn(),
  approvePeerWeeklyReport: vi.fn(),
  requestPeerWeeklyRevision: vi.fn(),
}));
vi.mock("@/lib/client/iskur-workspace", () => ({
  getIskurWorkspace: vi.fn(),
}));

const WAITING = reviewQueueItem();
const DAILY = reviewQueueItem({
  id: "d1",
  kind: PeerReportKind.Daily,
  day: "2026-11-12",
  submittedAt: "2026-11-12T18:00:00Z",
  status: PeerReportStatus.Approved,
});
const MEETING = reviewQueueItem({
  id: "m1",
  kind: PeerReportKind.Meeting,
  mentorId: "u-outside",
  mentorName: "Elif Kaya",
  day: "2026-11-11",
  menteeName: "Deniz Yurt",
  coordinatorSupportNeeded: true,
  submittedAt: "2026-11-11T15:00:00Z",
});

beforeEach(() => {
  vi.mocked(getPeerReviewQueue)
    .mockReset()
    .mockResolvedValue([WAITING, DAILY, MEETING]);
  vi.mocked(getIskurWorkspace).mockReset().mockResolvedValue(iskurWorkspace());
});

describe("PeerReportsView", () => {
  it("groups the program's reports by İŞKUR unit, unit-less mentors last, waiting summaries first", async () => {
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);

    const unit = await screen.findByRole("region", {
      name: "Kreatif ve Dijital Üretim",
    });
    expect(getPeerReviewQueue).toHaveBeenCalledWith(REVIEW_PROGRAM);
    expect(screen.getByText("1 haftalık özet karar bekliyor")).toBeVisible();
    const waiting = within(unit).getByRole("link", {
      name: /Ayşe Yıldız, Haftalık özet/,
    });
    expect(waiting).toHaveAttribute(
      "href",
      `/coordinator/programs/${REVIEW_PROGRAM}/peer-reports/weekly/${WAITING.id}`,
    );
    // "İncelemede" is the default chip, so the approved daily report waits behind "Tümü".
    expect(within(unit).queryByText(/Günlük rapor/)).toBeNull();

    const noUnit = screen.getByRole("region", { name: "Birimi yok" });
    const meeting = within(noUnit).getByRole("link", {
      name: /Elif Kaya, Görüşme raporu/,
    });
    expect(meeting).toHaveTextContent("Mentee: Deniz Yurt");
    expect(meeting).toHaveTextContent("Destek istendi");
    expect(
      screen
        .getAllByRole("region")
        .map((region) => region.getAttribute("aria-labelledby")),
    ).toEqual(["peer-reports-unit-unit1", "peer-reports-unit-none"]);
  });

  it("filters by status and by unit", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerReportsView programId={REVIEW_PROGRAM} />);
    await screen.findByRole("region", { name: "Kreatif ve Dijital Üretim" });

    await user.click(screen.getByRole("button", { name: "Onaylandı" }));
    expect(screen.getByRole("button", { name: "Onaylandı" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("link", { name: /Ayşe Yıldız, Günlük rapor/ }),
    ).toBeVisible();
    expect(screen.queryByRole("region", { name: "Birimi yok" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Tümü" }));
    await user.selectOptions(screen.getByLabelText("Birim"), "unit1");
    expect(screen.queryByRole("region", { name: "Birimi yok" })).toBeNull();
    expect(screen.getAllByRole("link", { name: /Ayşe Yıldız/ })).toHaveLength(
      2,
    );
  });

  it("lists every report without units when the İŞKUR workspace can't be read", async () => {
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
    expect(within(noUnit).getAllByRole("link")).toHaveLength(2);
    expect(screen.queryByLabelText("Birim")).toBeNull();
  });

  it("says when nothing was sent, and offers a retry when the list fails", async () => {
    vi.mocked(getPeerReviewQueue).mockResolvedValueOnce([]);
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
