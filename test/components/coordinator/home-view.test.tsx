import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoordinatorHomeView } from "@/components/coordinator/home-view";
import { useEdition } from "@/hooks/use-edition";
import {
  CoordinatorAgendaKind,
  type CoordinatorOverview,
} from "@/interfaces/coordinator-overview";
import { ProgramLifecycle } from "@/interfaces/coordinator-program";
import { Edition } from "@/interfaces/edition";
import { ProgramFeature, ProgramType } from "@/interfaces/program";
import { getCoordinatorOverview } from "@/lib/client/coordinator-overview";
import { getCoordinatorPrograms } from "@/lib/client/coordinator-programs";
import { getCoordinatorWarnings } from "@/lib/client/coordinator-warnings";
import { getIskurWeekSummary } from "@/lib/client/iskur-weeks";
import { coordinatorProgram } from "@test/fixtures/coordinator-programs";
import { createCoordinatorWarning } from "@test/fixtures/coordinator-warnings";
import { createIskurWeekSummary } from "@test/fixtures/iskur-weeks";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-overview", () => ({
  getCoordinatorOverview: vi.fn(),
}));
vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorPrograms: vi.fn(async () => []),
}));
vi.mock("@/hooks/use-edition", () => ({ useEdition: vi.fn() }));
vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurWeekSummary: vi.fn(async () => []),
}));
vi.mock("@/lib/client/coordinator-warnings", () => ({
  getCoordinatorWarnings: vi.fn(async () => []),
  handleCoordinatorWarning: vi.fn(),
}));

const NO_ACTIONS = {
  pendingMentors: [],
  awaitingTeams: [],
  missingNotes: [],
  reportsToReview: [],
  unscheduledMatches: [],
  waitingRequests: [],
};

function overview(
  overrides: Partial<CoordinatorOverview> = {},
): CoordinatorOverview {
  const inTwoDays = new Date(Date.now() + 2 * 86_400_000).toISOString();
  return {
    programs: [
      {
        id: "program-1",
        name: "METU Stars 2026",
        lifecycle: ProgramLifecycle.Active,
      },
    ],
    metrics: {
      activeMentorships: 64,
      mentoredTeams: 36,
      activeMentors: 28,
      staleMentorships: 6,
      overdueActions: 9,
      openBottlenecks: 4,
      slowMentors: 3,
    },
    nextMeeting: {
      meetingId: "meeting-1",
      title: "Mentorluk Görüşmesi — Ürün Stratejisi",
      scheduledAt: inTwoDays,
      durationMinutes: 60,
      meetLink: "https://meet.google.com/abc-defg-hij",
      sequence: 3,
      mentorId: "mentor-1",
      mentorName: "Nihan Öztürk",
      mentorTitle: "UX/UI",
      organizationId: "org-1",
      organizationName: "Atlas AI",
      founderName: "Gamze Kozak",
      peer: false,
    },
    agenda: [
      {
        kind: CoordinatorAgendaKind.Deadline,
        title: "Ara Rapor Teslimi",
        subtitle: "METU Stars 2026",
        at: inTwoDays,
        allDay: false,
      },
    ],
    actions: {
      ...NO_ACTIONS,
      awaitingTeams: [
        {
          organizationId: "org-2",
          name: "Terra",
          programId: "program-1",
          programName: "METU Stars 2026",
          waitingDays: 4,
        },
      ],
    },
    ...overrides,
  };
}

function overviewWithTwoRequestsOfOneMentor() {
  const request = {
    requestId: "request-1",
    programId: "program-1",
    programName: "İŞKUR 26-27",
    mentorName: "Ece Mentor",
    menteeName: "Elif Su",
    waitingDays: 4,
  };
  return overview({
    metrics: { ...overview().metrics, slowMentors: 1 },
    actions: {
      ...NO_ACTIONS,
      waitingRequests: [
        request,
        { ...request, requestId: "request-2", menteeName: "Deniz Ak" },
      ],
    },
  });
}

describe("CoordinatorHomeView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useEdition).mockReturnValue(Edition.Teknokent);
  });

  it("shows the metrics, the next meeting and the week's agenda", async () => {
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());

    renderWithQueryClient(<CoordinatorHomeView />);

    expect(await screen.findByText("Aktif mentorluk")).toBeInTheDocument();
    expect(screen.getByText("36 takım · 28 mentor")).toBeInTheDocument();
    expect(
      screen.getByText("Mentorluk Görüşmesi — Ürün Stratejisi"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Online · Google Meet · 3. görüşme"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Görüşmeye katıl" }),
    ).toHaveAttribute("href", "https://meet.google.com/abc-defg-hij");
    expect(screen.getByText("Ara Rapor Teslimi")).toBeInTheDocument();
    expect(screen.getByText("Son tarih")).toBeInTheDocument();
  });

  it("reads in English", async () => {
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    const user = userEvent.setup();
    renderWithQueryClient(
      <InLocale locale="en">
        <CoordinatorHomeView />
      </InLocale>,
    );

    expect(await screen.findByText("Active mentorships")).toBeInTheDocument();
    expect(screen.getByText("36 teams · 28 mentors")).toBeInTheDocument();
    expect(
      screen.getByText("Online · Google Meet · Meeting 3"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Join the meeting" }),
    ).toBeInTheDocument();
    const row = screen.getByRole("button", {
      name: /Teams waiting for a match/,
    });
    expect(row).toHaveTextContent("the oldest 4 days ago");
    await user.click(row);
    expect(screen.getByText("waiting for 4 days")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Match" })).toBeInTheDocument();
  });

  it("switches to today's agenda", async () => {
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorHomeView />);

    await user.click(await screen.findByRole("button", { name: /^Bugün/ }));

    expect(
      screen.getByText("Bu aralıkta planlanmış bir şey yok."),
    ).toBeInTheDocument();
  });

  it("lists teams waiting for a mentor when the row is opened", async () => {
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorHomeView />);

    const row = await screen.findByRole("button", {
      name: /Eşleşme bekleyen takım/,
    });
    expect(row).toHaveTextContent("en eskisi 4 gün önce");
    expect(screen.queryByText("Terra")).not.toBeInTheDocument();
    await user.click(row);

    expect(screen.getByText("Terra")).toBeInTheDocument();
    expect(screen.getByText("4 gündür bekliyor")).toBeInTheDocument();
  });

  it("reloads for the chosen program", async () => {
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorHomeView />);

    await user.selectOptions(await screen.findByRole("combobox"), "program-1");

    expect(getCoordinatorOverview).toHaveBeenCalledWith("program-1");
  });

  it("links Aktif mentorluk to the ongoing matches of the chosen program in the ODTÜ edition", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorHomeView />);

    expect(
      await screen.findByRole("link", { name: /Aktif mentorluk/ }),
    ).toHaveAttribute("href", "/coordinator/mentorships?filter=ongoing");

    await user.selectOptions(screen.getByRole("combobox"), "program-1");

    expect(
      await screen.findByRole("link", { name: /Aktif mentorluk/ }),
    ).toHaveAttribute(
      "href",
      "/coordinator/mentorships?filter=ongoing&program=program-1",
    );
  });

  it("opens the waiting requests from Katılım / iletişim problemi and moves the focus to their row", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(
      overviewWithTwoRequestsOfOneMentor(),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorHomeView />);

    const card = await screen.findByRole("button", {
      name: /Katılım \/ iletişim problemi/,
    });
    const row = screen.getByRole("button", { name: /Yanıt bekleyen talep/ });
    expect(row).toHaveAttribute("aria-expanded", "false");

    await user.click(card);

    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(row).toHaveFocus();
  });

  it("counts one mentor on the card and lists both of their requests in the row", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(
      overviewWithTwoRequestsOfOneMentor(),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorHomeView />);

    const card = await screen.findByRole("button", {
      name: /Katılım \/ iletişim problemi/,
    });
    expect(within(card).getByText("1")).toBeInTheDocument();

    await user.click(card);

    expect(
      screen.getByRole("button", { name: /Yanıt bekleyen talep/ }),
    ).toHaveTextContent("2 talep");
    expect(screen.getByText("Elif Su → Ece Mentor")).toBeInTheDocument();
    expect(screen.getByText("Deniz Ak → Ece Mentor")).toBeInTheDocument();
  });

  it("keeps Katılım / iletişim problemi plain when no request waits", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(
      overview({ actions: NO_ACTIONS }),
    );
    renderWithQueryClient(<CoordinatorHomeView />);

    expect(
      await screen.findByText("Katılım / iletişim problemi"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Katılım \/ iletişim problemi/ }),
    ).not.toBeInTheDocument();
  });

  it("keeps both cards plain in the Teknokent edition", async () => {
    vi.mocked(getCoordinatorOverview).mockResolvedValue(
      overviewWithTwoRequestsOfOneMentor(),
    );
    renderWithQueryClient(<CoordinatorHomeView />);

    expect(await screen.findByText("Aktif mentorluk")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Aktif mentorluk/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Katılım / iletişim problemi")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Katılım \/ iletişim problemi/ }),
    ).not.toBeInTheDocument();
  });

  it("says so when nothing needs a decision", async () => {
    vi.mocked(getCoordinatorOverview).mockResolvedValue(
      overview({
        nextMeeting: null,
        actions: NO_ACTIONS,
      }),
    );

    renderWithQueryClient(<CoordinatorHomeView />);

    expect(
      await screen.findByText("Şu an bekleyen bir aksiyon yok."),
    ).toBeInTheDocument();
    expect(screen.getByText("Planlanmış bir görüşme yok.")).toBeInTheDocument();
  });

  it("reads a peer program's cards, next session and actions in the ODTÜ edition", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    const base = overview();
    vi.mocked(getCoordinatorOverview).mockResolvedValue(
      overview({
        metrics: { ...base.metrics, mentoredTeams: 25, activeMentors: 12 },
        nextMeeting: base.nextMeeting && {
          ...base.nextMeeting,
          title: "Akran görüşmesi",
          meetLink: null,
          mentorTitle: null,
          organizationName: "Can Mentee",
          founderName: null,
          peer: true,
        },
        actions: {
          ...NO_ACTIONS,
          reportsToReview: [
            {
              reportId: "report-1",
              programId: "program-1",
              programName: "İŞKUR 26-27",
              mentorName: "Ece Mentor",
              weekStart: "2026-12-07",
              waitingDays: 2,
            },
          ],
          unscheduledMatches: [
            {
              requestId: "match-1",
              programId: "program-1",
              programName: "İŞKUR 26-27",
              mentorName: "Ece Mentor",
              menteeName: "Deniz Ak",
              waitingDays: 5,
            },
          ],
          waitingRequests: [
            {
              requestId: "request-1",
              programId: "program-1",
              programName: "İŞKUR 26-27",
              mentorName: "Ece Mentor",
              menteeName: "Elif Su",
              waitingDays: 4,
            },
          ],
        },
      }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorHomeView />);

    expect(
      await screen.findByText("25 öğrenci · 12 mentor"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("14 gündür görüşme yok, planlanan da yok"),
    ).toBeInTheDocument();
    expect(screen.getByText("Koordinatör bekleyen")).toBeInTheDocument();
    expect(
      screen.getByText("48 saatte gönderilmeyen rapor · süresi geçen görev"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("destek isteyen rapor · ekip değişikliği · itiraz"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("3 günden uzun yanıtsız talep"),
    ).toBeInTheDocument();
    expect(screen.getByText("Can Mentee")).toBeInTheDocument();
    expect(screen.getByText("Mentee")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Onay bekleyen haftalık rapor/ }),
    );
    expect(screen.getByText("İŞKUR 26-27 · 7 Ara haftası")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Ece Mentor adlı mentorun haftalık raporunu incele",
      }),
    ).toHaveAttribute(
      "href",
      "/coordinator/programs/program-1/peer-reports/weekly/report-1",
    );

    await user.click(
      screen.getByRole("button", { name: /Görüşmesi planlanmamış eşleşme/ }),
    );
    expect(screen.getByText("Ece Mentor ↔ Deniz Ak")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Ece Mentor ve Deniz Ak eşleşmesini Mentorluklarım'da aç",
      }),
    ).toHaveAttribute("href", "/coordinator/mentorships");

    const waiting = screen.getByRole("button", {
      name: /Yanıt bekleyen talep/,
    });
    expect(waiting).toHaveTextContent("1 talep");
    await user.click(waiting);
    expect(screen.getByText("Elif Su → Ece Mentor")).toBeInTheDocument();
  });

  it("shows the İŞKUR weekly-log box in the ODTÜ edition only", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    vi.mocked(getIskurWeekSummary).mockResolvedValueOnce([
      createIskurWeekSummary({ programId: "program-1" }),
    ]);
    renderWithQueryClient(<CoordinatorHomeView />);
    expect(
      await screen.findByRole("heading", { name: "İŞKUR haftalık kayıtları" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tabloyu aç" })).toHaveAttribute(
      "href",
      "/coordinator/programs/program-1/iskur#haftalik-kayitlar",
    );
  });

  it("never asks for the İŞKUR box in the Teknokent edition", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Teknokent);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    renderWithQueryClient(<CoordinatorHomeView />);
    expect(await screen.findAllByText("METU Stars 2026")).not.toHaveLength(0);
    expect(getIskurWeekSummary).not.toHaveBeenCalled();
    expect(getCoordinatorWarnings).not.toHaveBeenCalled();
    expect(getCoordinatorPrograms).not.toHaveBeenCalled();
  });

  it("opens the running program's management summary", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    vi.mocked(getCoordinatorPrograms).mockResolvedValueOnce([
      coordinatorProgram({
        type: ProgramType.Semester,
        features: [ProgramFeature.PeerMentoring],
        myFeatures: [ProgramFeature.PeerMentoring],
        startDate: null,
      }),
    ]);
    renderWithQueryClient(<CoordinatorHomeView />);
    expect(
      await screen.findByRole("link", { name: "Yönetim özeti" }),
    ).toHaveAttribute("href", "/coordinator/programs/program-1/report");
  });

  it("shows the warnings box for the chosen program in the ODTÜ edition", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(overview());
    vi.mocked(getCoordinatorWarnings).mockResolvedValueOnce([
      createCoordinatorWarning({ programId: "program-1" }),
    ]);
    renderWithQueryClient(<CoordinatorHomeView />);
    expect(
      await screen.findByRole("heading", { name: "Yardıma ihtiyacı olanlar" }),
    ).toBeInTheDocument();
  });

  it("reads the peer actions in English", async () => {
    vi.mocked(useEdition).mockReturnValue(Edition.Odtu);
    vi.mocked(getCoordinatorOverview).mockResolvedValue(
      overview({
        actions: {
          ...NO_ACTIONS,
          waitingRequests: [
            {
              requestId: "request-1",
              programId: "program-1",
              programName: "İŞKUR 26-27",
              mentorName: "Ece Mentor",
              menteeName: "Elif Su",
              waitingDays: 4,
            },
          ],
        },
      }),
    );
    renderWithQueryClient(
      <InLocale locale="en">
        <CoordinatorHomeView />
      </InLocale>,
    );

    expect(
      await screen.findByText("36 students · 28 mentors"),
    ).toBeInTheDocument();
    expect(screen.getByText("Waiting on a coordinator")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Requests waiting for an answer/ }),
    ).toHaveTextContent("1 request");
  });
});
