import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerMeetingReportView } from "@/components/coordinator/peer-meeting-report-view";
import {
  PeerReportKind,
  type PeerReviewedReport,
} from "@/interfaces/peer-report-review";
import { PeerReportStatus } from "@/interfaces/peer-reports";
import { getPeerMeetingReport } from "@/lib/client/peer-report-review";
import { REVIEW_PROGRAM } from "@test/fixtures/peer-report-review";
import { completePeerMeetingReportFixture } from "@test/fixtures/peer-reports";
import { renderWithQueryClient } from "@test/test-utils";

const search = vi.hoisted(() => ({ current: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/coordinator/programs/p1/peer-reports/meetings/report-1",
  useSearchParams: () => new URLSearchParams(search.current),
}));
vi.mock("@/components/coordinator/program-detail-frame", () => ({
  ProgramDetailFrame: ({
    children,
  }: {
    children: (detail: unknown) => ReactNode;
  }) => <>{children({})}</>,
}));
vi.mock("@/lib/client/peer-report-review", () => ({
  getPeerMeetingReport: vi.fn(),
}));

function reviewed(
  overrides: Partial<PeerReviewedReport> = {},
): PeerReviewedReport {
  return {
    kind: PeerReportKind.Meeting,
    id: "report-1",
    programId: REVIEW_PROGRAM,
    mentor: { id: "u-mentor", fullName: "Mert Demir" },
    meeting: completePeerMeetingReportFixture({
      status: PeerReportStatus.InReview,
      editable: false,
      submittedAt: "2026-11-12T12:00:00Z",
      coordinatorSupportNeeded: true,
    }),
    daily: null,
    weekly: null,
    ...overrides,
  };
}

function show() {
  renderWithQueryClient(
    <PeerMeetingReportView programId={REVIEW_PROGRAM} reportId="report-1" />,
  );
}

beforeEach(() => {
  search.current = "";
  vi.mocked(getPeerMeetingReport).mockReset().mockResolvedValue(reviewed());
});

describe("PeerMeetingReportView", () => {
  it("reads the whole report, evaluation included, with a way back to Görüşmeler", async () => {
    show();

    expect(
      await screen.findByRole("heading", { name: "Görüşme raporu" }),
    ).toBeInTheDocument();
    expect(getPeerMeetingReport).toHaveBeenCalledWith("report-1");
    expect(screen.getByText(/Mert Demir · Ayşe Yıldız/)).toBeInTheDocument();
    expect(screen.getByText("İlk staj başvurusu.")).toBeInTheDocument();
    expect(
      screen.getByText("Hedef şirket listesi çıkardık."),
    ).toBeInTheDocument();
    expect(screen.getByText("CV hazırlama")).toBeInTheDocument();
    expect(screen.getByText("Aktif dinleme")).toBeInTheDocument();
    expect(screen.getByText(/CV'yi yeniden yaz · Mentee/)).toBeInTheDocument();
    expect(screen.getByText("4/5")).toBeInTheDocument();
    expect(screen.getByText("Süreyi planlamak.")).toBeInTheDocument();
    expect(screen.getByText("Evet")).toBeInTheDocument();
    expect(screen.getByText("Takip görüşmesi")).toBeInTheDocument();
    expect(screen.getByText("Takip görüşmesi gerekmiyor")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Onayla" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Görüşmeler" })).toHaveAttribute(
      "href",
      "/coordinator/programs/p1/report",
    );
  });

  it("shows when a follow-up is needed, or that no time was given for it", async () => {
    vi.mocked(getPeerMeetingReport).mockResolvedValueOnce(
      reviewed({
        meeting: completePeerMeetingReportFixture({
          followUpNeeded: true,
          followUpAt: "2026-11-19T11:00:00Z",
        }),
      }),
    );
    show();

    expect(await screen.findByText("Takip görüşmesi")).toBeInTheDocument();
    expect(screen.getByText(/19 Kasım 2026/)).toBeInTheDocument();
    expect(
      screen.queryByText("Takip görüşmesi gerekmiyor"),
    ).not.toBeInTheDocument();
  });

  it("says a follow-up is needed even when its time is not set", async () => {
    vi.mocked(getPeerMeetingReport).mockResolvedValueOnce(
      reviewed({
        meeting: completePeerMeetingReportFixture({
          followUpNeeded: true,
          followUpAt: null,
        }),
      }),
    );
    show();

    expect(
      await screen.findByText("Gerekiyor, zamanı belirtilmedi"),
    ).toBeInTheDocument();
  });

  it("goes back to Görüşmeler with the filters and page it came with", async () => {
    search.current = "from=2026-11-01&to=2026-11-30&state=HELD&page=3&evil=1";
    show();

    expect(
      await screen.findByRole("link", { name: "Görüşmeler" }),
    ).toHaveAttribute(
      "href",
      "/coordinator/programs/p1/report?from=2026-11-01&to=2026-11-30&state=HELD&page=3",
    );
  });

  it("marks what the mentor left empty instead of leaving it out", async () => {
    vi.mocked(getPeerMeetingReport).mockResolvedValue(
      reviewed({
        meeting: completePeerMeetingReportFixture({
          topics: [],
          skills: [],
          actions: [],
          outcome: null,
          productivity: null,
          coordinatorSupportNeeded: null,
        }),
      }),
    );
    show();

    expect(await screen.findByText("Konu seçilmedi.")).toBeInTheDocument();
    expect(screen.getByText("Beceri seçilmedi.")).toBeInTheDocument();
    expect(screen.getByText("Eylem adımı eklenmedi.")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3);
  });

  it("doesn't show another program's report here", async () => {
    vi.mocked(getPeerMeetingReport).mockResolvedValue(
      reviewed({ programId: "another" }),
    );
    show();

    expect(
      await screen.findByText(/Bu rapor başka bir programa ait/),
    ).toBeInTheDocument();
    expect(screen.queryByText("İlk staj başvurusu.")).not.toBeInTheDocument();
  });

  it("says when the report can't be loaded and tries again", async () => {
    const user = userEvent.setup();
    vi.mocked(getPeerMeetingReport)
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce(reviewed());
    show();

    expect(await screen.findByText("Rapor yüklenemedi.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(await screen.findByText("İlk staj başvurusu.")).toBeInTheDocument();
  });
});
