import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerReportDetailView } from "@/components/coordinator/peer-report-detail-view";
import { PeerReportKind } from "@/interfaces/peer-report-review";
import { PeerReportStatus } from "@/interfaces/peer-reports";
import { ClientApiError } from "@/lib/client/api";
import {
  approvePeerWeeklyReport,
  getPeerReviewedReport,
  requestPeerWeeklyRevision,
} from "@/lib/client/peer-report-review";
import {
  REVIEW_PROGRAM,
  reviewedReport,
  WEEKLY_ID,
} from "@test/fixtures/peer-report-review";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("next/navigation", () => ({
  usePathname: () => "/coordinator/programs/p1/peer-reports/weekly/w1",
}));
vi.mock("@/components/coordinator/program-detail-frame", () => ({
  ProgramDetailFrame: ({
    children,
  }: {
    children: (detail: unknown) => ReactNode;
  }) => <>{children({})}</>,
}));
vi.mock("@/lib/client/peer-report-review", () => ({
  getPeerReviewQueue: vi.fn(),
  getPeerReviewedReport: vi.fn(),
  approvePeerWeeklyReport: vi.fn(),
  requestPeerWeeklyRevision: vi.fn(),
}));

function show(kind: PeerReportKind) {
  renderWithQueryClient(
    <PeerReportDetailView
      programId={REVIEW_PROGRAM}
      kind={kind}
      reportId={WEEKLY_ID}
    />,
  );
}

beforeEach(() => {
  vi.mocked(getPeerReviewedReport)
    .mockReset()
    .mockResolvedValue(reviewedReport(PeerReportKind.Weekly));
  vi.mocked(approvePeerWeeklyReport)
    .mockReset()
    .mockResolvedValue(
      reviewedReport(PeerReportKind.Weekly, PeerReportStatus.Approved),
    );
  vi.mocked(requestPeerWeeklyRevision)
    .mockReset()
    .mockResolvedValue(
      reviewedReport(PeerReportKind.Weekly, PeerReportStatus.RevisionRequested),
    );
});

describe("PeerReportDetailView", () => {
  it("shows a weekly summary in review and approves it", async () => {
    const user = userEvent.setup();
    show(PeerReportKind.Weekly);

    expect(
      await screen.findByRole("heading", { name: "Haftalık özet" }),
    ).toBeVisible();
    expect(getPeerReviewedReport).toHaveBeenCalledWith(
      PeerReportKind.Weekly,
      WEEKLY_ID,
    );
    expect(screen.getByText("Staj başvurusu kaygısı.")).toBeVisible();
    expect(screen.getByText("Gelecek hafta planı")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Mentor raporları" }),
    ).toHaveAttribute(
      "href",
      `/coordinator/programs/${REVIEW_PROGRAM}/peer-reports`,
    );

    await user.click(screen.getByRole("button", { name: "Onayla" }));
    expect(approvePeerWeeklyReport).toHaveBeenCalledWith(WEEKLY_ID);
    expect(await screen.findByText("Haftalık özet onaylandı.")).toBeVisible();
    expect(screen.getByText("Bu hafta onaylandı.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Onayla" })).toBeNull();
  });

  it("asks for a revision only with a note, and can be cancelled", async () => {
    const user = userEvent.setup();
    show(PeerReportKind.Weekly);
    await user.click(
      await screen.findByRole("button", { name: "Revizyon iste" }),
    );
    const send = screen.getByRole("button", { name: "Revizyonu gönder" });
    expect(send).toBeDisabled();

    await user.type(screen.getByLabelText("Mentora notun"), "   ");
    expect(send).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.getByRole("button", { name: "Onayla" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Revizyon iste" }));
    await user.type(
      screen.getByLabelText("Mentora notun"),
      " Hedefleri biraz daha aç. ",
    );
    await user.click(screen.getByRole("button", { name: "Revizyonu gönder" }));
    expect(requestPeerWeeklyRevision).toHaveBeenCalledWith(
      WEEKLY_ID,
      "Hedefleri biraz daha aç.",
    );
    expect(
      await screen.findByText("Revizyon isteği mentora gönderildi."),
    ).toBeVisible();
    expect(screen.getByText("Mentordan düzeltme bekleniyor.")).toBeVisible();
  });

  it("keeps the form when the decision fails", async () => {
    vi.mocked(approvePeerWeeklyReport).mockRejectedValue(
      new ClientApiError("Conflict", 409),
    );
    const user = userEvent.setup();
    show(PeerReportKind.Weekly);
    await user.click(await screen.findByRole("button", { name: "Onayla" }));
    expect(
      await screen.findByText("Karar kaydedilemedi. Tekrar dene."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Onayla" })).toBeEnabled();
  });

  it("reads a daily report without a decision of its own", async () => {
    vi.mocked(getPeerReviewedReport).mockResolvedValue(
      reviewedReport(PeerReportKind.Daily),
    );
    show(PeerReportKind.Daily);

    expect(
      await screen.findByRole("heading", { name: "Günlük rapor" }),
    ).toBeVisible();
    expect(screen.getByText("İki görüşme yaptım.")).toBeVisible();
    expect(
      screen.getByText(
        "Günlük ve görüşme raporları haftalık özetle birlikte onaylanır.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Onayla" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("reads a meeting report with its mentee and topics", async () => {
    const report = reviewedReport(PeerReportKind.Meeting);
    vi.mocked(getPeerReviewedReport).mockResolvedValue(report);
    show(PeerReportKind.Meeting);

    expect(
      await screen.findByRole("heading", { name: "Görüşme raporu" }),
    ).toBeVisible();
    expect(
      screen.getAllByText(report.meeting?.mentee.fullName ?? "").length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("region", { name: "Görüşme" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Revizyon iste" })).toBeNull();
  });

  it("offers a retry when the report can't be loaded", async () => {
    vi.mocked(getPeerReviewedReport).mockRejectedValue(
      new ClientApiError("Not found", 404),
    );
    show(PeerReportKind.Weekly);
    expect(await screen.findByText("Rapor yüklenemedi.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeVisible();
  });
});
