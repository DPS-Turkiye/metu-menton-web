import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurHomeView } from "@/components/student/iskur-home-view";
import { useIskurTeamReveal } from "@/hooks/use-iskur-team-reveal";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  PeerMentorGateState,
  PeerTopicCategory,
  type PeerMentoringRequest,
  type PeerMentorProfile,
} from "@/interfaces/peer-mentoring";
import { ClientApiError } from "@/lib/client/api";
import { getIskurChannels } from "@/lib/client/iskur-channels";
import { getIskurTeamReveal } from "@/lib/client/iskur-onboarding";
import { getIskurWeek } from "@/lib/client/iskur-weeks";
import { getAvailabilitySettings } from "@/lib/client/mentor-profile";
import { decideMentorRequest } from "@/lib/client/mentor-requests";
import {
  getPeerMentorProfile,
  getReceivedPeerRequests,
} from "@/lib/client/peer-mentoring";
import {
  announcementsChannel,
  iskurChannel,
} from "@test/fixtures/iskur-channels";
import { reveal } from "@test/fixtures/iskur-onboarding";
import { primaryButtons, renderWithQueryClient } from "@test/test-utils";

// The shared home is ODTÜ öğrenci's screen; here it only shows where the İŞKUR blocks land.
// Bu Haftam asks for the assessment statement too; not an İŞKUR statement case here.
vi.mock("@/lib/client/iskur-assessment-statement", () => ({
  getMyIskurAssessmentStatement: () =>
    Promise.resolve({ programId: "p1", canSend: false, latest: null }),
}));
vi.mock("@/lib/client/iskur-onboarding", () => ({
  getIskurTeamReveal: vi.fn(),
  getIskurOnboarding: vi.fn(),
}));
vi.mock("@/lib/client/iskur-channels", () => ({
  getIskurChannels: vi.fn(),
}));
vi.mock("@/components/iskur/team-change-request", () => ({
  IskurTeamChangeRequest: () => null,
}));
vi.mock("@/lib/client/iskur-weeks", () => ({
  getIskurLeaderQueue: vi.fn().mockResolvedValue({
    weekStart: "2026-11-16",
    people: [],
  }),
  getIskurWeek: vi.fn().mockRejectedValue(new Error("not placed")),
}));
vi.mock("@/components/student/home-view", () => ({
  StudentHomeView: ({
    top,
    main,
    aside,
  }: {
    top?: ReactNode;
    main?: ReactNode;
    aside?: ReactNode;
  }) => (
    <div>
      <div data-testid="home-top">{top}</div>
      <div data-testid="home-main">{main}</div>
      <div data-testid="home-aside">{aside}</div>
    </div>
  ),
}));

const gate = { state: PeerMentorGateState.Earned };
vi.mock("@/hooks/use-peer-mentor-give", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-peer-mentor-give")>()),
  usePeerMentorGate: () => ({
    state: gate.state,
    gateAward: null,
    expired: false,
    isLoading: false,
    sessionBehind: false,
  }),
}));
vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerMentorProfile: vi.fn(),
  getReceivedPeerRequests: vi.fn(),
}));
vi.mock("@/lib/client/mentor-profile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/mentor-profile")>()),
  getAvailabilitySettings: vi.fn(),
}));
vi.mock("@/lib/client/mentor-requests", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/mentor-requests")>()),
  decideMentorRequest: vi.fn(async () => ({})),
}));

const PROFILE: PeerMentorProfile = {
  categories: [PeerTopicCategory.CareerInternship],
  subTopics: [],
  strongCourses: [],
  projects: [],
  erasmus: null,
  helpWith: "Staj ve CV konusunda yardımcı olurum.",
  linkedinUrl: null,
  department: "Endüstri Mühendisliği",
  classYear: 4,
  menteeCapacity: 4,
  acceptingRequests: true,
  levels: {},
  experiences: [],
  meetingPlace: null,
};

function received(
  id: string,
  name: string,
  status: MentorshipRequestStatus,
): PeerMentoringRequest {
  return {
    id,
    mentor: { userId: "me", fullName: "Mert Demir", department: null },
    mentee: { userId: `student-${id}`, fullName: name, department: null },
    category: PeerTopicCategory.CareerInternship,
    message: "Staj başvurusu için CV'me bakar mısın?",
    status,
    createdAt: "2026-11-08T17:52:00Z",
    acceptedAt: null,
    proposedStartsAt: null,
    format: null,
    cancellation: null,
  };
}

/** Says when the team reveal has answered, so "nothing shows" is checked after the data, not before it. */
function RevealLoaded() {
  const { isLoading } = useIskurTeamReveal();
  return isLoading ? null : <span>yüklendi</span>;
}

beforeEach(() => {
  vi.clearAllMocks();
  gate.state = PeerMentorGateState.Earned;
  vi.mocked(getIskurTeamReveal).mockRejectedValue(
    new ClientApiError("yok", 404),
  );
  vi.mocked(getIskurChannels).mockResolvedValue({
    channels: [],
    totalUnread: 0,
  });
  vi.mocked(getPeerMentorProfile).mockResolvedValue(PROFILE);
  vi.mocked(getAvailabilitySettings).mockResolvedValue({
    rules: [],
    exceptions: [],
    menteeCapacity: 4,
    defaultMeetingDurationMinutes: 30,
    meetingBufferMinutes: 0,
  });
  vi.mocked(getReceivedPeerRequests).mockResolvedValue([
    received("r1", "Zeynep Koç", MentorshipRequestStatus.Pending),
    received("r2", "Can Tekin", MentorshipRequestStatus.Pending),
    received("r3", "Ayşe Yılmaz", MentorshipRequestStatus.Accepted),
  ]);
});

describe("IskurHomeView", () => {
  it("adds Mentorluk verdiğim and Mentor profilin for a published peer mentor", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<IskurHomeView />);

    const giving = await screen.findByRole("region", {
      name: "Mentorluk verdiğim",
    });
    expect(screen.getByTestId("home-main")).toContainElement(giving);
    expect(await within(giving).findByText("Zeynep Koç")).toBeVisible();
    expect(within(giving).getByText("Can Tekin")).toBeVisible();
    expect(within(giving).queryByText("Ayşe Yılmaz")).toBeNull();
    expect(
      primaryButtons().filter((button) => giving.contains(button)),
    ).toEqual([]);
    expect(
      within(giving).getByRole("link", { name: "Mentorluk Ver" }),
    ).toHaveAttribute("href", "/student/peer-mentoring?as=MENTOR");

    const card = screen.getByRole("region", { name: "Mentor profilin" });
    expect(screen.getByTestId("home-aside")).toContainElement(card);
    expect(within(card).getByText("1 / 4 mentee")).toBeVisible();
    expect(within(card).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );

    const zeynep = within(giving).getByText("Zeynep Koç").closest("li");
    if (!zeynep) throw new Error("row missing");
    await user.click(within(zeynep).getByRole("button", { name: "Kabul Et" }));
    await waitFor(() =>
      expect(vi.mocked(decideMentorRequest).mock.calls[0]?.[0]).toMatchObject({
        id: "r1",
        status: MentorshipRequestStatus.Accepted,
      }),
    );
  });

  it("marks only unanswered requests as new, and shows the capacity once the requests are in", async () => {
    let answer: (requests: PeerMentoringRequest[]) => void = () => undefined;
    vi.mocked(getReceivedPeerRequests).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    renderWithQueryClient(<IskurHomeView />);

    const card = await screen.findByRole("region", { name: "Mentor profilin" });
    expect(within(card).queryByText(/mentee$/)).toBeNull();
    expect(within(card).queryByRole("progressbar")).toBeNull();

    answer([
      received("r1", "Zeynep Koç", MentorshipRequestStatus.Pending),
      received("r2", "Can Tekin", MentorshipRequestStatus.MoreInfoRequested),
    ]);
    const giving = await screen.findByRole("region", {
      name: "Mentorluk verdiğim",
    });
    const zeynep = (await within(giving).findByText("Zeynep Koç")).closest(
      "li",
    );
    const can = within(giving).getByText("Can Tekin").closest("li");
    if (!zeynep || !can) throw new Error("row missing");
    expect(within(zeynep).getByText("Yeni talep")).toBeVisible();
    expect(within(can).queryByText("Yeni talep")).toBeNull();
    expect(within(can).getByText("Bilgi istendi")).toBeVisible();
    expect(await within(card).findByText("0 / 4 mentee")).toBeVisible();
  });

  it("reads the capacity from the saved availability settings, like the Mentorluk Ver card", async () => {
    vi.mocked(getAvailabilitySettings).mockResolvedValue({
      rules: [],
      exceptions: [],
      menteeCapacity: 6,
      defaultMeetingDurationMinutes: 30,
      meetingBufferMinutes: 0,
    });
    renderWithQueryClient(<IskurHomeView />);

    const card = await screen.findByRole("region", { name: "Mentor profilin" });
    expect(await within(card).findByText("1 / 6 mentee")).toBeVisible();
  });

  it("points a badge holder without a profile to the wizard", async () => {
    vi.mocked(getPeerMentorProfile).mockResolvedValue(null);
    renderWithQueryClient(<IskurHomeView />);

    expect(
      await screen.findByRole("link", { name: "Mentor profilini oluştur" }),
    ).toHaveAttribute("href", "/student/peer-mentoring/profile");
    expect(screen.getByTestId("home-main")).toBeEmptyDOMElement();
    expect(getReceivedPeerRequests).not.toHaveBeenCalled();
    expect(getAvailabilitySettings).not.toHaveBeenCalled();
  });

  it("keeps the shared home when the profile can't be read, instead of offering the wizard", async () => {
    vi.mocked(getPeerMentorProfile).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<IskurHomeView />);

    await waitFor(() => expect(getPeerMentorProfile).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByTestId("home-aside")).toBeEmptyDOMElement(),
    );
    expect(
      screen.queryByRole("link", { name: "Mentor profilini oluştur" }),
    ).toBeNull();
  });

  it("points an İŞKUR student without the badge to Mentorluk Ver", async () => {
    gate.state = PeerMentorGateState.NoBadge;
    renderWithQueryClient(<IskurHomeView />);

    expect(
      await screen.findByRole("link", { name: "Mentorluk Ver'e git" }),
    ).toHaveAttribute("href", "/student/peer-mentoring?as=MENTOR");
    expect(getPeerMentorProfile).not.toHaveBeenCalled();
  });

  it("tells an İŞKUR intern without the badge that becoming a mentor is optional", async () => {
    gate.state = PeerMentorGateState.NoBadge;
    vi.mocked(getIskurTeamReveal).mockResolvedValue(reveal());
    renderWithQueryClient(<IskurHomeView />);

    expect(await screen.findByText("Rozet bekleniyor")).toBeInTheDocument();
    expect(
      screen.getByText(/İsteğe bağlı: İŞKUR'daki çalışman rozeti beklemez\./),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Mentorluk Ver'e git" }),
    ).toHaveAttribute("href", "/student/peer-mentoring?as=MENTOR");
  });

  it("keeps the training text for a student who is not an İŞKUR intern", async () => {
    gate.state = PeerMentorGateState.NoBadge;
    renderWithQueryClient(<IskurHomeView />);

    expect(
      await screen.findByText(
        "Programının eğitimini tamamla, rozetini al ve diğer öğrencilere mentorluk ver.",
      ),
    ).toBeInTheDocument();
    await vi.waitFor(() => expect(getIskurTeamReveal).toHaveBeenCalled());
    expect(screen.queryByText("Rozet bekleniyor")).toBeNull();
  });

  it("leaves the shared home alone for everyone else", async () => {
    gate.state = PeerMentorGateState.Hidden;
    renderWithQueryClient(
      <>
        <IskurHomeView />
        <RevealLoaded />
      </>,
    );

    expect(await screen.findByText("yüklendi")).toBeInTheDocument();
    expect(screen.getByTestId("home-top")).toBeEmptyDOMElement();
    expect(screen.getByTestId("home-main")).toBeEmptyDOMElement();
    expect(screen.getByTestId("home-aside")).toBeEmptyDOMElement();
    expect(getIskurWeek).not.toHaveBeenCalled();
  });

  it("lays a placed intern's team out in both columns, with the channels listed once (Figma 6.1)", async () => {
    gate.state = PeerMentorGateState.NoBadge;
    vi.mocked(getIskurTeamReveal).mockResolvedValue(reveal());
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [announcementsChannel(), iskurChannel({ unopened: true })],
      totalUnread: 0,
    });
    renderWithQueryClient(<IskurHomeView />);

    const main = screen.getByTestId("home-main");
    const aside = screen.getByTestId("home-aside");
    expect(
      await within(main).findByRole("region", { name: "Kime sorarım?" }),
    ).toBeInTheDocument();
    expect(
      within(aside).getByRole("region", { name: "Ekibim" }),
    ).toBeInTheDocument();
    expect(
      await within(aside).findByRole("link", { name: /Genel Duyurular/ }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Genel Duyurular/ }),
    ).toHaveLength(1);
    // The opened-channels note stays a status line in the main column, not a second list.
    expect(
      within(main).getByText(/Kanalların açıldı: Medya ve Kreatif Üretim/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("home-top")).toBeEmptyDOMElement();
  });

  it("puts the wait for placement above both columns and keeps the channel card until Ekibim exists", async () => {
    gate.state = PeerMentorGateState.NoBadge;
    vi.mocked(getIskurTeamReveal).mockResolvedValue(
      reveal({ placement: null }),
    );
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [announcementsChannel()],
      totalUnread: 0,
    });
    renderWithQueryClient(<IskurHomeView />);

    expect(
      await within(screen.getByTestId("home-top")).findByText(
        "Yerleştirme bekleniyor",
      ),
    ).toBeInTheDocument();
    const aside = screen.getByTestId("home-aside");
    expect(
      await within(aside).findByRole("region", { name: "Ekibim" }),
    ).toBeInTheDocument();
    expect(
      within(aside).getByRole("link", { name: /Genel Duyurular/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Kime sorarım?" })).toBeNull();
  });

  it("gives an intern their week even when the badge side shows nothing", async () => {
    gate.state = PeerMentorGateState.Hidden;
    vi.mocked(getIskurTeamReveal).mockResolvedValue(reveal());
    renderWithQueryClient(<IskurHomeView />);

    await vi.waitFor(() => expect(getIskurWeek).toHaveBeenCalled());
    expect(
      await screen.findByRole("region", { name: "Ekibim" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Mentorluk Ver'e git" }),
    ).toBeNull();
  });
});
