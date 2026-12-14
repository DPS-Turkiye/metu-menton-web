import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerReportDetailView } from "@/components/coordinator/peer-report-detail-view";
import { PeerReportStatus } from "@/interfaces/peer-reports";
import { ClientApiError } from "@/lib/client/api";
import {
  approvePeerWeeklyReport,
  getPeerWeeklyReport,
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
  getPeerWeeklyReport: vi.fn(),
  approvePeerWeeklyReport: vi.fn(),
  requestPeerWeeklyRevision: vi.fn(),
}));

function show() {
  renderWithQueryClient(
    <PeerReportDetailView programId={REVIEW_PROGRAM} reportId={WEEKLY_ID} />,
  );
}

beforeEach(() => {
  vi.mocked(getPeerWeeklyReport)
    .mockReset()
    .mockResolvedValue(reviewedReport());
  vi.mocked(approvePeerWeeklyReport)
    .mockReset()
    .mockResolvedValue(reviewedReport(PeerReportStatus.Approved));
  vi.mocked(requestPeerWeeklyRevision)
    .mockReset()
    .mockResolvedValue(reviewedReport(PeerReportStatus.RevisionRequested));
});

describe("PeerReportDetailView", () => {
  it("shows a weekly summary in review, approves it and moves focus to the decision", async () => {
    const user = userEvent.setup();
    show();

    expect(
      await screen.findByRole("heading", { name: "Haftalık özet" }),
    ).toBeVisible();
    expect(getPeerWeeklyReport).toHaveBeenCalledWith(WEEKLY_ID);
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
    expect(screen.getByRole("heading", { name: "Karar" })).toHaveFocus();
  });

  it("asks for a revision only with a note, moving focus to the note and back on cancel", async () => {
    const user = userEvent.setup();
    show();
    await user.click(
      await screen.findByRole("button", { name: "Revizyon iste" }),
    );
    expect(screen.getByLabelText("Mentora notun")).toHaveFocus();
    const send = screen.getByRole("button", { name: "Revizyonu gönder" });
    expect(send).toBeDisabled();

    await user.type(screen.getByLabelText("Mentora notun"), "   ");
    expect(send).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.getByRole("button", { name: "Revizyon iste" })).toHaveFocus();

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
    expect(screen.getByRole("heading", { name: "Karar" })).toHaveFocus();
  });

  it("keeps the buttons when the decision fails for another reason", async () => {
    vi.mocked(approvePeerWeeklyReport).mockRejectedValue(
      new ClientApiError("Down", 500),
    );
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole("button", { name: "Onayla" }));
    expect(
      await screen.findByText("Karar kaydedilemedi. Tekrar dene."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Onayla" })).toBeEnabled();
  });

  it("on a 409 reads the week again and says it was already decided", async () => {
    vi.mocked(approvePeerWeeklyReport).mockRejectedValue(
      new ClientApiError("Conflict", 409),
    );
    const user = userEvent.setup();
    show();
    const approve = await screen.findByRole("button", { name: "Onayla" });
    // Someone else approved it meanwhile; the next read shows that.
    vi.mocked(getPeerWeeklyReport).mockResolvedValue(
      reviewedReport(PeerReportStatus.Approved),
    );
    await user.click(approve);

    expect(
      await screen.findByText(
        "Bu hafta için karar zaten verilmiş; güncel durum gösteriliyor.",
      ),
    ).toBeVisible();
    expect(await screen.findByText("Bu hafta onaylandı.")).toBeVisible();
    expect(getPeerWeeklyReport).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Onayla" })).toBeNull();
    expect(screen.queryByText("Karar kaydedilemedi. Tekrar dene.")).toBeNull();
  });

  it("doesn't show a week of another program inside this one", async () => {
    vi.mocked(getPeerWeeklyReport).mockResolvedValue(
      reviewedReport(PeerReportStatus.InReview, { programId: "p-other" }),
    );
    show();
    expect(
      await screen.findByText(
        "Bu rapor başka bir programa ait; o programın Raporlar sekmesinden aç.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Onayla" })).toBeNull();
  });

  it("keeps the answers' list free of non-answers", async () => {
    show();
    await screen.findByRole("heading", { name: "Haftalık özet" });
    for (const list of document.querySelectorAll("dl")) {
      for (const child of list.children) {
        expect(child.tagName).toBe("DIV");
      }
    }
  });

  it("offers a retry when the report can't be loaded", async () => {
    vi.mocked(getPeerWeeklyReport).mockRejectedValue(
      new ClientApiError("Not found", 404),
    );
    show();
    expect(await screen.findByText("Rapor yüklenemedi.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeVisible();
  });
});
