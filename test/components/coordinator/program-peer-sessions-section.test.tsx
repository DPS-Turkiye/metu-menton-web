import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramPeerSessionsSection } from "@/components/coordinator/program-peer-sessions-section";
import { ProgramLifecycle } from "@/interfaces/coordinator-program";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { ProgramFeature, ProgramType } from "@/interfaces/program";
import {
  PeerSessionReportState,
  PeerSessionState,
  SessionsExportFormat,
  type ProgramPeerSessions,
  type ProgramPeerSessionsFilter,
} from "@/interfaces/program-report";
import { getCoordinatorPrograms } from "@/lib/client/coordinator-programs";
import {
  downloadProgramPeerSessions,
  getProgramPeerSession,
  getProgramPeerSessions,
} from "@/lib/client/program-report";
import { useToastStore } from "@/stores/toast-store";
import { coordinatorProgram } from "@test/fixtures/coordinator-programs";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-report", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/program-report")>()),
  getProgramPeerSessions: vi.fn(),
  getProgramPeerSession: vi.fn(),
  downloadProgramPeerSessions: vi.fn(),
}));
vi.mock("@/lib/client/coordinator-programs", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/client/coordinator-programs")
  >()),
  getCoordinatorPrograms: vi.fn(),
}));
const navigation = vi.hoisted(() => ({
  pathname: "/coordinator/programs/program-1/report",
  search: "",
  push: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

const PEER_SEMESTER = {
  type: ProgramType.Semester,
  features: [ProgramFeature.PeerMentoring],
  myFeatures: [ProgramFeature.PeerMentoring],
};
const SEMESTERS = [
  coordinatorProgram({
    ...PEER_SEMESTER,
    id: "program-0",
    name: "2026 Bahar",
    lifecycle: ProgramLifecycle.Completed,
    startDate: "2026-02-16",
    endDate: "2026-06-12",
  }),
  coordinatorProgram({
    ...PEER_SEMESTER,
    id: "program-1",
    name: "2026 Güz",
    startDate: "2026-09-28",
    endDate: "2027-01-15",
  }),
];

const MONTH: ProgramPeerSessionsFilter = {
  from: "2026-12-01",
  to: "2026-12-31",
  mentorId: "",
  menteeId: "",
  state: null,
};

function sessions(
  overrides: Partial<ProgramPeerSessions> = {},
): ProgramPeerSessions {
  return {
    programId: "program-1",
    from: "2026-12-01",
    to: "2026-12-31",
    sessions: {
      content: [
        {
          meetingId: "meeting-1",
          scheduledAt: "2026-12-10T08:30:00Z",
          durationMinutes: 45,
          format: PeerMeetingFormat.Online,
          category: PeerTopicCategory.CareerInternship,
          mentor: { id: "mentor-1", name: "Mert Demir" },
          mentee: { id: "mentee-1", name: "Ayşe Yıldız" },
          state: PeerSessionState.Held,
          rating: 4.5,
        },
        {
          meetingId: "meeting-2",
          scheduledAt: "2026-12-09T08:30:00Z",
          durationMinutes: 30,
          format: null,
          category: null,
          mentor: null,
          mentee: { id: "mentee-2", name: "Ece Yılmaz" },
          state: PeerSessionState.NoShow,
          rating: null,
        },
      ],
      page: 0,
      size: 20,
      totalElements: 41,
      totalPages: 3,
    },
    mentors: [{ id: "mentor-1", name: "Mert Demir" }],
    mentees: [
      { id: "mentee-1", name: "Ayşe Yıldız" },
      { id: "mentee-2", name: "Ece Yılmaz" },
    ],
    ...overrides,
  };
}

describe("ProgramPeerSessionsSection", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 11, 12) });
    vi.mocked(getProgramPeerSessions).mockResolvedValue(sessions());
    vi.mocked(getCoordinatorPrograms).mockResolvedValue(SEMESTERS);
    vi.mocked(downloadProgramPeerSessions).mockResolvedValue(undefined);
  });

  afterEach(() => {
    navigation.search = "";
    navigation.pathname = "/coordinator/programs/program-1/report";
    navigation.push.mockReset();
    navigation.replace.mockReset();
    window.getSelection()?.removeAllRanges();
    vi.useRealTimers();
    vi.mocked(getProgramPeerSessions).mockReset();
    vi.mocked(downloadProgramPeerSessions).mockReset();
  });

  it("starts on the current month and lists each session with its status and rating", async () => {
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);

    const table = await screen.findByRole("table", { name: "Görüşmeler" });
    expect(getProgramPeerSessions).toHaveBeenCalledWith("program-1", MONTH, 0);
    const [, held, noShow] = within(table).getAllByRole("row");
    expect(held).toHaveTextContent("Mert Demir");
    expect(held).toHaveTextContent("Ayşe Yıldız");
    expect(held).toHaveTextContent("Kariyer ve Staj");
    expect(held).toHaveTextContent("Çevrim içi");
    expect(held).toHaveTextContent("45 dk");
    expect(held).toHaveTextContent("Yapıldı");
    expect(held).toHaveTextContent("4,5");
    expect(noShow).toHaveTextContent("Silinmiş hesap");
    expect(noShow).toHaveTextContent("Gelmedi");
    expect(screen.getByText("41 görüşme")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Görüşme sayfaları" }),
    ).toHaveTextContent("1 / 3");
  });

  it("opens a session's details from its date or anywhere on its row", async () => {
    const user = userEvent.setup();
    const [held, noShow] = sessions().sessions.content;
    if (!held || !noShow) throw new Error("fixture has two rows");
    vi.mocked(getProgramPeerSession).mockImplementation(
      async (_programId, meetingId) => ({
        session: meetingId === held.meetingId ? held : noShow,
        report: PeerSessionReportState.NotSent,
        reportId: null,
      }),
    );
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);

    const table = await screen.findByRole("table", { name: "Görüşmeler" });
    const [, , noShowRow] = within(table).getAllByRole("row");
    if (!noShowRow) throw new Error("no-show row missing");
    await user.click(within(noShowRow).getByText("Gelmedi"));
    expect(
      screen.getByRole("dialog", { name: "Görüşme ayrıntısı" }),
    ).toHaveTextContent("Henüz puanlanmadı");
    expect(getProgramPeerSession).toHaveBeenCalledWith(
      "program-1",
      "meeting-2",
    );

    await user.click(screen.getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(
      within(table).getByRole("button", {
        name: /Ayşe Yıldız: görüşmenin ayrıntılarını aç/,
      }),
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("Mert Demir");
  });

  it("doesn't open a row when a click ends selecting its text", async () => {
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    const table = await screen.findByRole("table", { name: "Görüşmeler" });
    const name = within(table).getByText("Mert Demir");
    const range = document.createRange();
    range.selectNodeContents(name);
    window.getSelection()?.addRange(range);

    fireEvent.click(name);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens on the filters and page in the address and keeps the address in step", async () => {
    navigation.search =
      "from=2026-11-01&to=2026-11-30&mentorId=mentor-1&state=HELD&page=2";
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);

    await screen.findByRole("table", { name: "Görüşmeler" });
    expect(getProgramPeerSessions).toHaveBeenCalledWith(
      "program-1",
      {
        from: "2026-11-01",
        to: "2026-11-30",
        mentorId: "mentor-1",
        menteeId: "",
        state: PeerSessionState.Held,
      },
      1,
    );
    expect(navigation.replace).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Durum"), {
      target: { value: PeerSessionState.NoShow },
    });
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenLastCalledWith(
        "/coordinator/programs/program-1/report?from=2026-11-01&to=2026-11-30&mentorId=mentor-1&state=NO_SHOW",
        { scroll: false },
      ),
    );
  });

  it("filters by mentor, mentee and status, back on the first page", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    await screen.findByRole("table", { name: "Görüşmeler" });

    await user.click(screen.getByRole("button", { name: "Sonraki" }));
    await waitFor(() =>
      expect(getProgramPeerSessions).toHaveBeenCalledWith(
        "program-1",
        MONTH,
        1,
      ),
    );
    await user.selectOptions(screen.getByLabelText("Mentor"), "Mert Demir");
    await user.selectOptions(
      screen.getByLabelText("Mentee"),
      screen.getByRole("option", { name: "Ece Yılmaz" }),
    );
    await user.selectOptions(screen.getByLabelText("Durum"), "Gelmedi");

    await waitFor(() =>
      expect(getProgramPeerSessions).toHaveBeenLastCalledWith(
        "program-1",
        {
          ...MONTH,
          mentorId: "mentor-1",
          menteeId: "mentee-2",
          state: PeerSessionState.NoShow,
        },
        0,
      ),
    );
  });

  it("downloads every row the filters match and shows why when the file cannot be prepared", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    await screen.findByRole("table", { name: "Görüşmeler" });
    await user.selectOptions(
      screen.getByLabelText("Mentee"),
      screen.getByRole("option", { name: "Ece Yılmaz" }),
    );

    await user.click(
      screen.getByRole("button", { name: "Görüşmeleri CSV olarak indir" }),
    );
    await waitFor(() =>
      expect(downloadProgramPeerSessions).toHaveBeenCalledWith(
        "program-1",
        { ...MONTH, menteeId: "mentee-2" },
        SessionsExportFormat.Csv,
      ),
    );

    vi.mocked(downloadProgramPeerSessions).mockRejectedValue(new Error("down"));
    await user.click(
      screen.getByRole("button", {
        name: "Görüşmeleri Excel (.xlsx) olarak indir",
      }),
    );
    await waitFor(() =>
      expect(
        useToastStore.getState().toasts.map((toast) => toast.message),
      ).toContain("down"),
    );
  });

  it("asks for a valid range before listing or downloading", async () => {
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    await screen.findByRole("table", { name: "Görüşmeler" });

    fireEvent.change(screen.getByLabelText("Bitiş"), {
      target: { value: "2026-11-01" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Bitiş tarihi başlangıçtan önce olamaz.",
    );
    expect(
      screen.getByRole("button", { name: "Görüşmeleri CSV olarak indir" }),
    ).toBeDisabled();
  });

  it("says what is wrong with the days: an empty one or more than a year", async () => {
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    await screen.findByRole("table", { name: "Görüşmeler" });

    fireEvent.change(screen.getByLabelText("Bitiş"), { target: { value: "" } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Başlangıç ve bitiş tarihini seç.",
    );

    fireEvent.change(screen.getByLabelText("Bitiş"), {
      target: { value: "2028-01-01" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tarih aralığı en fazla bir yıl olabilir.",
    );
  });

  it("drops a picked mentor the new days don't have, so the list and the file aren't filtered by them", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    await screen.findByRole("table", { name: "Görüşmeler" });
    await user.selectOptions(screen.getByLabelText("Mentor"), "Mert Demir");
    await waitFor(() =>
      expect(getProgramPeerSessions).toHaveBeenLastCalledWith(
        "program-1",
        { ...MONTH, mentorId: "mentor-1" },
        0,
      ),
    );

    vi.mocked(getProgramPeerSessions).mockResolvedValue(
      sessions({ mentors: [{ id: "mentor-2", name: "Kemal Arslan" }] }),
    );
    fireEvent.change(screen.getByLabelText("Başlangıç"), {
      target: { value: "2026-11-01" },
    });

    await waitFor(() =>
      expect(getProgramPeerSessions).toHaveBeenLastCalledWith(
        "program-1",
        { ...MONTH, from: "2026-11-01" },
        0,
      ),
    );
    expect(screen.getByLabelText("Mentor")).toHaveValue("");
    await user.click(
      screen.getByRole("button", { name: "Görüşmeleri CSV olarak indir" }),
    );
    await waitFor(() =>
      expect(downloadProgramPeerSessions).toHaveBeenLastCalledWith(
        "program-1",
        { ...MONTH, from: "2026-11-01" },
        SessionsExportFormat.Csv,
      ),
    );
  });

  it("shows that the rows are the previous filter's while the new one loads", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    await screen.findByRole("table", { name: "Görüşmeler" });
    vi.mocked(getProgramPeerSessions).mockReturnValue(new Promise(() => {}));

    await user.selectOptions(screen.getByLabelText("Durum"), "Gelmedi");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Güncelleniyor…",
    );
    expect(screen.getByRole("table", { name: "Görüşmeler" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  it("says so when no session matches", async () => {
    vi.mocked(getProgramPeerSessions).mockResolvedValue(
      sessions({
        sessions: {
          content: [],
          page: 0,
          size: 20,
          totalElements: 0,
          totalPages: 0,
        },
      }),
    );
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);

    expect(
      await screen.findByText("Bu filtrelerle görüşme yok."),
    ).toBeInTheDocument();
    // One page needs no paging.
    expect(
      screen.queryByRole("navigation", { name: "Görüşme sayfaları" }),
    ).not.toBeInTheDocument();
  });

  it("shows the whole semester, and says so until the days change", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);
    const semester = await screen.findByLabelText("Dönem");
    expect(semester).toHaveDisplayValue("Seçilen tarihler");
    expect(
      within(semester)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Seçilen tarihler", "2026 Güz", "2026 Bahar"]);

    await user.selectOptions(semester, "2026 Güz");

    await waitFor(() =>
      expect(getProgramPeerSessions).toHaveBeenLastCalledWith(
        "program-1",
        { ...MONTH, from: "2026-09-28", to: "2027-01-15" },
        0,
      ),
    );
    expect(semester).toHaveDisplayValue("2026 Güz");
    expect(navigation.push).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Başlangıç"), {
      target: { value: "2026-10-01" },
    });
    expect(semester).toHaveDisplayValue("Seçilen tarihler");
  });

  it.each(["coordinator", "admin"])(
    "opens another semester's report for its whole range, in the %s area",
    async (area) => {
      navigation.pathname = `/${area}/programs/program-1/report`;
      const user = userEvent.setup();
      renderWithQueryClient(
        <ProgramPeerSessionsSection programId="program-1" />,
      );

      await user.selectOptions(
        await screen.findByLabelText("Dönem"),
        "2026 Bahar",
      );

      expect(navigation.push).toHaveBeenCalledWith(
        `/${area}/programs/program-0/report?from=2026-02-16&to=2026-06-12`,
      );
    },
  );

  it("offers no semester when none can be shown whole", async () => {
    vi.mocked(getCoordinatorPrograms).mockResolvedValue([]);
    renderWithQueryClient(<ProgramPeerSessionsSection programId="program-1" />);

    await screen.findByRole("table", { name: "Görüşmeler" });
    expect(screen.queryByLabelText("Dönem")).not.toBeInTheDocument();
  });
});
