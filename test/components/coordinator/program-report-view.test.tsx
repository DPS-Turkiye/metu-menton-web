import { screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { describe, expect, it, vi } from "vitest";

import { ProgramReportView } from "@/components/coordinator/program-report-view";
import { useProgramReport } from "@/hooks/use-program-report";
import { ProgramFeature, ProgramType } from "@/interfaces/program";
import {
  meetingFeedbackState,
  programMeetingRatings,
  reportOverview,
} from "@test/fixtures/program-report";
import { successQuery } from "@test/mocks/query-results";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/coordinator/programs/program-1"),
}));

vi.mock("@/components/coordinator/management-summary-section", () => ({
  ManagementSummarySection: ({ program }: { program: { id: string } }) => (
    <div data-testid="management-summary">{program.id}</div>
  ),
}));

vi.mock("@/components/coordinator/program-sessions-section", () => ({
  ProgramSessionsSection: ({ programId }: { programId: string }) => (
    <div data-testid="program-sessions">{programId}</div>
  ),
}));

vi.mock("@/components/coordinator/program-statistics-section", () => ({
  ProgramStatisticsSection: ({ programId }: { programId: string }) => (
    <div data-testid="program-statistics">{programId}</div>
  ),
}));

vi.mock("@/components/coordinator/program-peer-sessions-section", () => ({
  ProgramPeerSessionsSection: ({ programId }: { programId: string }) => (
    <div data-testid="program-peer-sessions">{programId}</div>
  ),
}));

vi.mock("@/hooks/use-program-report", () => ({
  useProgramReport: vi.fn(() => ({
    data: reportOverview(),
    isLoading: false,
    error: null,
  })),
  useProgramMeetingRatings: () => ({
    data: programMeetingRatings(),
    isLoading: false,
    error: null,
  }),
  useProgramMeetingFeedback: () => meetingFeedbackState(),
}));

describe("coordinator Program raporu", () => {
  it("shows the report for this one program only", () => {
    renderWithQueryClient(<ProgramReportView programId="program-1" />);

    expect(
      screen.getByRole("heading", { name: "Program raporu" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "ODTÜ Stars 2026" }),
    ).toHaveAttribute("href", "/coordinator/programs/program-1");
    expect(screen.getByText("4,3/5")).toBeInTheDocument();
    expect(screen.getByLabelText("Program").closest("label")).toHaveClass(
      "hidden",
    );
    expect(
      screen.queryByRole("button", { name: "Sistem Aktivitesi" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("program-statistics")).not.toBeInTheDocument();
    expect(screen.queryByTestId("management-summary")).not.toBeInTheDocument();
    expect(screen.getByTestId("program-sessions")).toHaveTextContent(
      "program-1",
    );
    // A startup program has no peer sessions to list.
    expect(
      screen.queryByTestId("program-peer-sessions"),
    ).not.toBeInTheDocument();
  });

  it("shows participant statistics for peer-mentoring programs", () => {
    const base = reportOverview();
    const first = base.programs[0];
    if (!first) throw new Error("missing fixture program");
    vi.mocked(useProgramReport).mockReturnValueOnce(
      successQuery({
        ...base,
        programs: [
          {
            ...first,
            type: ProgramType.Semester,
            features: [ProgramFeature.PeerMentoring],
          },
        ],
      }),
    );

    renderWithQueryClient(<ProgramReportView programId="program-1" />);

    expect(screen.getByTestId("program-statistics")).toHaveTextContent(
      "program-1",
    );
    expect(screen.getByTestId("management-summary")).toHaveTextContent(
      "program-1",
    );
  });

  it("lists the peer sessions of a program that runs peer mentoring", () => {
    const [startup] = reportOverview().programs;
    vi.mocked(useProgramReport).mockReturnValueOnce(
      successQuery(
        reportOverview({
          programs: startup
            ? [{ ...startup, type: ProgramType.PeerMentoring }]
            : [],
        }),
      ),
    );
    renderWithQueryClient(<ProgramReportView programId="program-1" />);

    expect(screen.getByTestId("program-peer-sessions")).toHaveTextContent(
      "program-1",
    );
  });

  it("keeps an admin's breadcrumbs in the admin workspace", () => {
    vi.mocked(usePathname).mockReturnValue("/admin/programs/program-1/report");
    renderWithQueryClient(<ProgramReportView programId="program-1" />);

    expect(screen.getByRole("link", { name: "Programlar" })).toHaveAttribute(
      "href",
      "/admin/programs",
    );
    expect(
      screen.getByRole("link", { name: "ODTÜ Stars 2026" }),
    ).toHaveAttribute("href", "/admin/programs/program-1");
  });
});
