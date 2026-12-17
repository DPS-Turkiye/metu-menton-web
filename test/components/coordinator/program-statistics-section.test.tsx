import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramStatisticsSection } from "@/components/coordinator/program-statistics-section";
import { SessionsExportFormat } from "@/interfaces/program-report";
import {
  ParticipantActivityFilter,
  ProgramParticipantRole,
} from "@/interfaces/program-statistics";
import {
  downloadProgramStatistics,
  getProgramStatistics,
} from "@/lib/client/program-report";
import { useToastStore } from "@/stores/toast-store";
import {
  idleStudentRow,
  peerMentorRow,
  programStatisticsFixture,
  studentRow,
} from "@test/fixtures/program-statistics";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-report", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/program-report")>()),
  getProgramStatistics: vi.fn(),
  downloadProgramStatistics: vi.fn(),
}));

describe("ProgramStatisticsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useToastStore.setState({ toasts: [] });
  });

  it("renders summary KPIs, populated table with role, mentor load and zero-activity student, and exports files", async () => {
    vi.mocked(getProgramStatistics).mockResolvedValue(
      programStatisticsFixture({
        participants: [
          peerMentorRow({
            mentorLoad: {
              activeMentees: 4,
              menteeCapacity: 4,
              openIncomingRequests: 2,
              acceptingRequests: false,
            },
          }),
          studentRow(),
          idleStudentRow(),
        ],
      }),
    );

    renderWithQueryClient(<ProgramStatisticsSection programId="program-1" />);

    const table = await screen.findByRole("table", {
      name: "Katılımcı istatistikleri",
    });
    expect(screen.getByText("Kayıtlı katılımcılar")).toBeInTheDocument();
    expect(screen.getByText("2 öğrenci · 1 akran mentoru")).toBeInTheDocument();
    expect(screen.getByText("1,5 saat")).toBeInTheDocument();
    expect(screen.getByText("Yapılan görüşmeler")).toBeInTheDocument();

    const [, mentorTr, activeTr, idleTr] = within(table).getAllByRole("row");
    expect(mentorTr).toHaveTextContent("Mentor Beta");
    expect(mentorTr).toHaveTextContent("Akran Mentoru");
    expect(mentorTr).toHaveTextContent("4 / 4 mentee");
    expect(mentorTr).toHaveTextContent("Talep kapalı");
    expect(mentorTr).toHaveTextContent("2 bekleyen talep");

    expect(activeTr).toHaveTextContent("Öğrenci Alpha");
    expect(activeTr).toHaveTextContent("1 kabul · 1 red · 1 açık");
    expect(activeTr).toHaveTextContent("Koordinatör eşleştirmesi: 2");
    expect(idleTr).not.toHaveTextContent("koordinatör eşleştirmesi");
    // One line under the requests KPI, one in the student's row.
    expect(screen.getAllByText("Koordinatör eşleştirmesi: 2")).toHaveLength(2);
    expect(activeTr).toHaveTextContent("2 yapıldı");
    expect(activeTr).toHaveTextContent("1 planlı · 1 iptal");
    expect(activeTr).toHaveTextContent("90 dk");

    expect(mentorTr).toHaveTextContent("0 görüşme aldı");
    expect(mentorTr).toHaveTextContent("4 görüşme verdi");
    expect(activeTr).toHaveTextContent("3 görüşme aldı");
    expect(activeTr).not.toHaveTextContent("verdi");

    expect(idleTr).toHaveTextContent("Öğrenci Zero");
    expect(idleTr).toHaveTextContent("0 yapıldı");
    expect(idleTr).toHaveTextContent("0 dk");

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Excel (.xlsx) indir" }),
    );
    await waitFor(() =>
      expect(downloadProgramStatistics).toHaveBeenCalledWith(
        "program-1",
        SessionsExportFormat.Xlsx,
        {},
      ),
    );
    await user.click(screen.getByRole("button", { name: "CSV indir" }));
    await waitFor(() =>
      expect(downloadProgramStatistics).toHaveBeenCalledWith(
        "program-1",
        SessionsExportFormat.Csv,
        {},
      ),
    );
  });

  it("filters by role and search query and shows a no-matches message when filtered out", async () => {
    vi.mocked(getProgramStatistics).mockResolvedValue(
      programStatisticsFixture(),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramStatisticsSection programId="program-1" />);
    await screen.findByText("Mentor Beta");

    await user.click(screen.getByRole("button", { name: "Akran Mentorları" }));
    expect(screen.getByText("Mentor Beta")).toBeInTheDocument();
    expect(screen.queryByText("Öğrenci Alpha")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Katılımcı ara"), "olmayan-kisi");
    expect(
      screen.getByText("Arama ve filtrelere uyan katılımcı bulunamadı."),
    ).toBeInTheDocument();
  });

  describe("mentoring activity filter", () => {
    async function renderStats() {
      vi.mocked(getProgramStatistics).mockResolvedValue(
        programStatisticsFixture(),
      );
      const user = userEvent.setup();
      renderWithQueryClient(<ProgramStatisticsSection programId="program-1" />);
      const table = await screen.findByRole("table", {
        name: "Katılımcı istatistikleri",
      });
      return { user, table };
    }

    function names(table: HTMLElement) {
      return within(table)
        .getAllByRole("rowheader")
        .map((cell) => within(cell).getByText(/Mentor|Öğrenci/).textContent);
    }

    it("shows everyone and the count by default, without the counting note", async () => {
      const { table } = await renderStats();

      expect(
        screen.getByRole("button", { name: "Tüm durumlar" }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("status")).toHaveTextContent("3 / 3 katılımcı");
      expect(names(table)).toEqual([
        "Mentor Beta",
        "Öğrenci Alpha",
        "Öğrenci Zero",
      ]);
      expect(
        screen.queryByText(/Gelmedi/, { exact: false }),
      ).not.toBeInTheDocument();
    });

    it("lists students and peer mentors with no session as a mentee for 'Mentorluk almayanlar'", async () => {
      const { user, table } = await renderStats();

      await user.click(
        screen.getByRole("button", { name: "Mentorluk almayanlar" }),
      );

      expect(names(table)).toEqual(["Mentor Beta", "Öğrenci Zero"]);
      expect(screen.getByRole("status")).toHaveTextContent("2 / 3 katılımcı");
      expect(
        screen.getByRole("group", { name: "Mentorluk durumuna göre filtrele" }),
      ).toHaveAccessibleDescription(/“Gelmedi” işaretlenen/);
    });

    it("lists people with no session at all for 'İkisi de yok'", async () => {
      const { user, table } = await renderStats();

      await user.click(screen.getByRole("button", { name: "İkisi de yok" }));

      expect(names(table)).toEqual(["Öğrenci Zero"]);
      expect(screen.getByRole("status")).toHaveTextContent("1 / 3 katılımcı");
    });

    it("shows the no-matches note and a zero count when every peer mentor gives mentoring", async () => {
      const { user } = await renderStats();

      await user.click(
        screen.getByRole("button", { name: "Mentorluk vermeyenler" }),
      );

      expect(
        screen.getByText("Arama ve filtrelere uyan katılımcı bulunamadı."),
      ).toBeInTheDocument();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("0 / 3 katılımcı");
    });

    it("counts search matches and says the download ignores the search", async () => {
      const { user, table } = await renderStats();
      expect(
        screen.queryByText(/İndirilen dosya aramaya uymaz/),
      ).not.toBeInTheDocument();

      await user.type(screen.getByLabelText("Katılımcı ara"), "Zero");

      expect(names(table)).toEqual(["Öğrenci Zero"]);
      expect(screen.getByRole("status")).toHaveTextContent("1 / 3 katılımcı");
      expect(
        screen.getByText(/İndirilen dosya aramaya uymaz/),
      ).toBeInTheDocument();
    });

    it("downloads only the people the role and activity pills select", async () => {
      const { user } = await renderStats();

      await user.click(screen.getByRole("button", { name: "Öğrenciler" }));
      await user.click(
        screen.getByRole("button", { name: "Mentorluk almayanlar" }),
      );
      await user.click(screen.getByRole("button", { name: "CSV indir" }));

      await waitFor(() =>
        expect(downloadProgramStatistics).toHaveBeenCalledWith(
          "program-1",
          SessionsExportFormat.Csv,
          {
            role: ProgramParticipantRole.Student,
            activity: ParticipantActivityFilter.NotTaking,
          },
        ),
      );
    });
  });

  it("shows the empty state when no participants are enrolled", async () => {
    vi.mocked(getProgramStatistics).mockResolvedValue(
      programStatisticsFixture({
        summary: {
          totalParticipants: 0,
          studentCount: 0,
          peerMentorCount: 0,
          requestsSent: 0,
          requestsAccepted: 0,
          requestsDeclined: 0,
          requestsOpen: 0,
          requestsHandMatched: 0,
          sessionsScheduled: 0,
          sessionsHeld: 0,
          sessionsCancelled: 0,
          totalMinutes: 0,
        },
        participants: [],
      }),
    );

    renderWithQueryClient(<ProgramStatisticsSection programId="program-1" />);

    expect(
      await screen.findByText("Bu programa kayıtlı katılımcı yok."),
    ).toBeInTheDocument();
  });

  it("renders English translations cleanly under the en locale", async () => {
    vi.mocked(getProgramStatistics).mockResolvedValue(
      programStatisticsFixture({
        participants: [
          peerMentorRow({
            mentorLoad: {
              activeMentees: 2,
              menteeCapacity: null,
              openIncomingRequests: 0,
              acceptingRequests: true,
            },
          }),
        ],
      }),
    );

    renderWithQueryClient(
      <InLocale locale="en">
        <ProgramStatisticsSection programId="program-1" />
      </InLocale>,
    );

    expect(
      screen.getByRole("heading", { name: "Participant statistics" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Peer Mentor")).toBeInTheDocument();
    expect(screen.getByText("2 mentees")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download Excel (.xlsx)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Not giving mentoring" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 of 1 participant");
    expect(screen.getByText("Gave 4 sessions")).toBeInTheDocument();
    expect(screen.getAllByText("Matched by a coordinator: 2")).toHaveLength(1);
  });

  it("hides the coordinator-match lines when nobody was matched by hand", async () => {
    const fixture = programStatisticsFixture({
      participants: [
        studentRow({
          requests: {
            sent: 3,
            accepted: 1,
            declined: 1,
            open: 1,
            handMatched: 0,
          },
        }),
      ],
    });
    vi.mocked(getProgramStatistics).mockResolvedValue({
      ...fixture,
      summary: { ...fixture.summary, requestsHandMatched: 0 },
    });

    renderWithQueryClient(<ProgramStatisticsSection programId="program-1" />);

    expect(await screen.findByText("Öğrenci Alpha")).toBeInTheDocument();
    expect(
      screen.queryByText(/Koordinatör eşleştirmesi/),
    ).not.toBeInTheDocument();
  });
});
