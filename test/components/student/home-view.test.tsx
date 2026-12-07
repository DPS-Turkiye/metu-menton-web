import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StudentHomeView } from "@/components/student/home-view";
import { useStudentHome } from "@/hooks/use-student-home";
import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
} from "@/interfaces/appointment";
import { ProgramFeature } from "@/interfaces/program";
import { getMyProgramFeatures } from "@/lib/client/program-features";
import { itemAt } from "@test/fixtures/list-assertions";
import {
  PEER_MENTORS_FIXTURE,
  peerMentoringRequestsFixture,
} from "@test/fixtures/peer-mentoring";
import { peerAppointment } from "@test/fixtures/student-appointments";
import { studentHomeModel } from "@test/fixtures/student-home";
import { setOfficeHoursOpen } from "@test/mocks/office-hours-open";
import { primaryButtons, renderWithQueryClient } from "@test/test-utils";

vi.mock(
  "@/hooks/use-office-hours-open",
  () => import("@test/mocks/office-hours-open"),
);
vi.mock("@/hooks/use-student-home", () => ({ useStudentHome: vi.fn() }));
vi.mock("@/lib/client/program-features", () => ({
  getMyProgramFeatures: vi.fn(),
}));

const officeHours = peerAppointment({
  id: "oh-1",
  requestId: null,
  kind: AppointmentKind.OfficeHours,
  category: null,
  // Office Hours slots name no format; a room is their place.
  format: null,
  onlineUrl: null,
  topic: "Ders seçimi ve staj planı",
  counterpart: {
    userId: "academician-1",
    fullName: "Elif Şahin",
    title: "Doç. Dr.",
    department: "Endüstri Mühendisliği",
  },
});
const alternative = peerAppointment({
  id: "oh-2",
  requestId: null,
  kind: AppointmentKind.OfficeHours,
  category: null,
  status: AppointmentStatus.AlternativeProposed,
  counterpart: {
    userId: "academician-2",
    fullName: "Ahmet Kaya",
    title: "Prof. Dr.",
    department: null,
  },
});

function homeReturns(overrides: Parameters<typeof studentHomeModel>[0] = {}) {
  vi.mocked(useStudentHome).mockReturnValue(studentHomeModel(overrides));
}

describe("StudentHomeView", () => {
  beforeEach(() => {
    setOfficeHoursOpen(true);
    homeReturns();
    vi.mocked(getMyProgramFeatures).mockResolvedValue([
      ProgramFeature.PeerMentoring,
      ProgramFeature.OfficeHours,
    ]);
  });

  it("greets the student by name", () => {
    renderWithQueryClient(<StudentHomeView />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Günaydın, Ayşe" }),
    ).toBeVisible();
  });

  it("greets without a name when the record has none", () => {
    homeReturns({ name: null });
    renderWithQueryClient(<StudentHomeView />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Günaydın" }),
    ).toBeVisible();
  });

  it("dates the day above the greeting", () => {
    renderWithQueryClient(<StudentHomeView />);
    expect(screen.getByText("Pazartesi, 9 Kasım")).toBeVisible();
  });

  it("puts the next session on its card with its status, place and a link to Randevularım", () => {
    homeReturns({
      next: { ...officeHours, place: "A-204" },
      nextDay: "tomorrow",
    });
    renderWithQueryClient(<StudentHomeView />);

    const card = screen.getByRole("region", {
      name: "Sıradaki randevun · yarın",
    });
    expect(within(card).getByText("Ders seçimi ve staj planı")).toBeVisible();
    expect(within(card).getByText("Onaylandı")).toBeVisible();
    expect(within(card).getByText("Office Hours · A-204")).toBeVisible();
    expect(
      within(card).getByRole("link", { name: "Görüşmeyi Gör" }),
    ).toHaveAttribute("href", "/student/appointments");
  });

  it("gives an online peer session its length, format and the join button, highlighted near the start", () => {
    const session = peerAppointment();
    homeReturns({
      next: session,
      nextDay: "today",
      nextMinutes: 45,
      nextJoin: { href: "https://meet.google.com/abc-defg-hij", live: false },
    });
    const { unmount } = renderWithQueryClient(<StudentHomeView />);

    const card = screen.getByRole("region", {
      name: "Sıradaki randevun · bugün",
    });
    expect(
      within(card).getByText("Akran Mentörlüğü · 45 dk · çevrim içi"),
    ).toBeVisible();
    const join = within(card).getByRole("link", {
      name: "Zeynep Demir ile görüşmeye katıl",
    });
    expect(join).toHaveAttribute(
      "href",
      "https://meet.google.com/abc-defg-hij",
    );
    expect(join.className).not.toContain("bg-action-primary-bg");
    unmount();

    homeReturns({
      next: session,
      nextDay: "today",
      nextJoin: { href: "https://meet.google.com/abc-defg-hij", live: true },
    });
    renderWithQueryClient(<StudentHomeView />);
    expect(screen.getByRole("link", { name: "Görüşmeyi Gör" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: /görüşmeye katıl/i }).className,
    ).toContain("bg-action-primary-bg");
  });

  it("tells the mentee the join button follows while the session's link is still to come", () => {
    homeReturns({
      next: peerAppointment({ onlineUrl: null }),
      nextAwaitsLink: true,
    });
    renderWithQueryClient(<StudentHomeView />);

    const card = screen.getByRole("region", { name: "Sıradaki randevun" });
    expect(
      within(card).getByText(
        "Görüşme bağlantısı henüz eklenmedi; eklenince “Görüşmeye katıl” düğmesi burada çıkar.",
      ),
    ).toBeVisible();
    expect(
      within(card).queryByRole("link", { name: /görüşmeye katıl/i }),
    ).toBeNull();
  });

  it("lets the peer mentor set the Meet link and either side give recording consent on the card", () => {
    homeReturns({
      next: peerAppointment({
        side: AppointmentSide.Mentor,
        onlineUrl: null,
        recording: {
          changeable: true,
          withinHours: true,
          sharedRoom: false,
          mine: false,
          theirs: false,
          transcriptReady: false,
          reportReady: false,
          missed: false,
          expired: false,
          stoppable: false,
          stopped: false,
          deletable: false,
          deleted: false,
          transcriptRetrying: false,
          transcriptFailed: false,
        },
      }),
      nextCanSetLink: true,
    });
    renderWithQueryClient(<StudentHomeView />);

    const card = screen.getByRole("region", { name: "Sıradaki randevun" });
    expect(
      within(card).getByRole("textbox", { name: "Google Meet bağlantısı" }),
    ).toBeVisible();
    expect(within(card).queryByText(/henüz eklenmedi/)).toBeNull();
    expect(within(card).getByText("Görüşme kaydı")).toBeVisible();
    expect(
      within(card).getByRole("switch", {
        name: "Bu görüşmenin kaydedilmesine onay veriyorum",
      }),
    ).toBeVisible();
    expect(
      within(card).queryByRole("link", { name: /görüşmeye katıl/i }),
    ).toBeNull();
  });

  it("asks for an answer to another offered time, old and new side by side", () => {
    homeReturns({
      reply: {
        ...alternative,
        startsAt: "2026-11-12T08:00:00.000Z",
        alternative: {
          startsAt: "2026-11-13T07:30:00.000Z",
          endsAt: "2026-11-13T08:00:00.000Z",
        },
      },
    });
    renderWithQueryClient(<StudentHomeView />);

    const card = screen.getByRole("region", { name: "Yanıtın gerekiyor" });
    expect(
      within(card).getByText("Prof. Dr. Ahmet Kaya yeni bir saat önerdi"),
    ).toBeVisible();
    expect(
      within(card).getByText("Per 12 Kas 11:00 yerine → Cum 13 Kas 10:30"),
    ).toBeVisible();
    expect(
      within(card).getByRole("link", { name: "Öneriyi yanıtla" }),
    ).toHaveAttribute("href", "/student/appointments");
  });

  it("leaves both cards out when nothing is ahead", () => {
    renderWithQueryClient(<StudentHomeView />);
    expect(screen.queryByText(/Sıradaki randevun/)).toBeNull();
    expect(screen.queryByText("Yanıtın gerekiyor")).toBeNull();
    expect(screen.getByText("Yanıt bekleyen talebin yok.")).toBeVisible();
  });

  it("offers the four quick actions with the appointment counts", () => {
    homeReturns({ confirmedCount: 2, requestCount: 1 });
    renderWithQueryClient(<StudentHomeView />);

    const quick = screen.getByRole("navigation", { name: "Hızlı işlemler" });
    expect(
      within(quick)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      "/student/office-hours",
      "/student/peer-mentoring",
      "/student/appointments",
      "/student/profile",
    ]);
    expect(within(quick).getByText("2 yaklaşan · 1 talep")).toBeVisible();
  });

  it("says Office Hours is coming soon on its shortcut, which still leads to the page", () => {
    setOfficeHoursOpen(false);
    renderWithQueryClient(<StudentHomeView />);
    const quick = screen.getByRole("navigation", { name: "Hızlı işlemler" });
    const link = within(quick)
      .getAllByRole("link")
      .find((item) => item.getAttribute("href") === "/student/office-hours");
    expect(link).toHaveTextContent("Çok yakında");
  });

  it("leaves out the Office Hours shortcut when the semester has it off", async () => {
    vi.mocked(getMyProgramFeatures).mockResolvedValue([
      ProgramFeature.PeerMentoring,
    ]);
    renderWithQueryClient(<StudentHomeView />);
    const quick = screen.getByRole("navigation", { name: "Hızlı işlemler" });
    await waitFor(() =>
      expect(
        within(quick)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual([
        "/student/peer-mentoring",
        "/student/appointments",
        "/student/profile",
      ]),
    );
  });

  it("drops the links to peer mentoring and Office Hours a semester has switched off", async () => {
    homeReturns({ mentors: PEER_MENTORS_FIXTURE.slice(0, 1) });
    vi.mocked(getMyProgramFeatures).mockResolvedValue([
      ProgramFeature.OfficeHours,
    ]);
    renderWithQueryClient(<StudentHomeView />);
    const mentors = screen.getByRole("region", {
      name: "Sana önerilen mentorlar",
    });
    await waitFor(() =>
      expect(
        within(mentors).queryByRole("link", { name: "Tümünü gör" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      within(
        screen.getByRole("region", { name: "Akademik danışmanın" }),
      ).getByRole("link", { name: "Randevu talep et" }),
    ).toBeInTheDocument();
  });

  it("keeps the advisor but not the Office Hours request when the semester has Office Hours off", async () => {
    vi.mocked(getMyProgramFeatures).mockResolvedValue([
      ProgramFeature.PeerMentoring,
    ]);
    renderWithQueryClient(<StudentHomeView />);
    const advisor = screen.getByRole("region", { name: "Akademik danışmanın" });
    await waitFor(() =>
      expect(
        within(advisor).queryByRole("link", { name: "Randevu talep et" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("shows the advisor with a way to ask for Office Hours", () => {
    renderWithQueryClient(<StudentHomeView />);
    const advisor = screen.getByRole("region", { name: "Akademik danışmanın" });
    expect(
      within(advisor).getByRole("link", { name: "Randevu talep et" }),
    ).toHaveAttribute("href", "/student/office-hours");
  });

  it("hides the advisor card without an advisor", () => {
    homeReturns({ advisor: null });
    renderWithQueryClient(<StudentHomeView />);
    expect(screen.queryByText("Akademik danışmanın")).not.toBeInTheDocument();
  });

  it("lists waiting requests with their state", () => {
    const request = itemAt(peerMentoringRequestsFixture(), 0);
    homeReturns({
      awaiting: [alternative],
      peerRequests: [request],
      requestCount: 2,
    });
    renderWithQueryClient(<StudentHomeView />);

    const pending = screen.getByRole("region", { name: "Bekleyen taleplerim" });
    expect(within(pending).getByText("2")).toBeVisible();
    expect(within(pending).getByRole("link", { name: "Tümü" })).toBeVisible();
    expect(within(pending).getByText("Alternatif Saat Önerildi")).toBeVisible();
    expect(within(pending).getByText(request.mentor.fullName)).toBeVisible();
    expect(within(pending).getByText("Onay Bekliyor")).toBeVisible();
  });

  it("recommends mentors as rows with the first reasons, each leading to the mentor's page", () => {
    const mentor = itemAt(PEER_MENTORS_FIXTURE, 0);
    homeReturns({ mentors: [mentor] });
    renderWithQueryClient(<StudentHomeView />);

    const section = screen.getByRole("region", {
      name: "Sana önerilen mentorlar",
    });
    expect(
      within(section).getByText(
        `Neden önerildi: ${mentor.recommendationReasons.slice(0, 2).join(" · ")}`,
      ),
    ).toBeVisible();
    expect(
      within(section).getByRole("link", {
        name: `Profili gör: ${mentor.fullName}`,
      }),
    ).toHaveAttribute(
      "href",
      `/student/peer-mentoring/mentors/${mentor.mentorId}`,
    );
  });

  it("keeps the red Primary for the answer that waits on the student", () => {
    homeReturns({
      next: officeHours,
      awaiting: [alternative],
      mentors: PEER_MENTORS_FIXTURE.slice(0, 2),
    });
    const { unmount } = renderWithQueryClient(<StudentHomeView />);
    expect(primaryButtons()).toHaveLength(0);
    unmount();

    homeReturns({ reply: alternative });
    renderWithQueryClient(<StudentHomeView />);
    expect(primaryButtons()).toHaveLength(1);
  });

  it("renders the extra blocks another edition adds", () => {
    renderWithQueryClient(
      <StudentHomeView main={<p>Ana blok</p>} aside={<p>Yan blok</p>} />,
    );
    expect(screen.getByText("Ana blok")).toBeVisible();
    expect(screen.getByText("Yan blok")).toBeVisible();
  });

  it("puts another edition's main blocks ahead of the suggested mentors", () => {
    homeReturns({ mentors: [itemAt(PEER_MENTORS_FIXTURE, 0)] });
    renderWithQueryClient(<StudentHomeView main={<p>Yapılacaklar blok</p>} />);
    const mentors = screen.getByRole("region", {
      name: "Sana önerilen mentorlar",
    });
    expect(
      screen.getByText("Yapılacaklar blok").compareDocumentPosition(mentors) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("lets the side blocks share the width when nothing fills the main column", () => {
    homeReturns({ mentors: [] });
    const { container } = renderWithQueryClient(
      <StudentHomeView main={null} aside={<p>Yan blok</p>} />,
    );
    const main = container.querySelector(".peer");
    // The layout switches on CSS (:empty), so the main column must render no node at all when it has nothing.
    expect(main).toBeEmptyDOMElement();
    expect(screen.getByText("Yan blok")).toBeVisible();
  });

  it("shows only the loading note until the data is in", () => {
    homeReturns({ ready: false, isLoading: true, greeting: null });
    renderWithQueryClient(<StudentHomeView />);
    expect(screen.getByText("Yükleniyor…")).toBeVisible();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Hızlı işlemler" }),
    ).not.toBeInTheDocument();
  });
});
