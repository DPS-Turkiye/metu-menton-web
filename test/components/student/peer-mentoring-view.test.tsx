import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerMentoringView } from "@/components/student/peer-mentoring-view";
import { BadgeCode, BadgeKind } from "@/interfaces/badges";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  PeerMentorGateState,
  PeerTopicCategory,
} from "@/interfaces/peer-mentoring";
import { peerTopicNames } from "@/lib/server/peer-topic-names";
import {
  addPeerMentoringRequestFixture,
  peerMentorCountsFixture,
  peerMentoringRequestsFixture,
  peerMentorsFixture,
  resetPeerMentoringFixtures,
} from "@test/fixtures/peer-mentoring";
import {
  InLocale,
  primaryButtons,
  renderWithQueryClient,
} from "@test/test-utils";

const gate = { state: PeerMentorGateState.Hidden };
vi.mock(
  "@/hooks/use-office-hours-open",
  () => import("@test/mocks/office-hours-open"),
);
vi.mock("@/hooks/use-peer-mentor-give", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-peer-mentor-give")>()),
  usePeerMentorGate: () => ({
    state: gate.state,
    gateAward: null,
    isLoading: false,
    sessionBehind: false,
  }),
}));

vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerRequestWindow: vi.fn(async () => ({ open: true })),
  getPeerCategories: vi.fn(async () => {
    const { PEER_TOPIC_CATEGORIES } =
      await import("@/interfaces/peer-mentoring");
    return [...PEER_TOPIC_CATEGORIES];
  }),
  getPeerMentors: vi.fn(async (filter) =>
    structuredClone(peerMentorsFixture(filter)),
  ),
  getPeerMentorCounts: vi.fn(async () => {
    const { PEER_TOPIC_CATEGORIES } =
      await import("@/interfaces/peer-mentoring");
    return peerMentorCountsFixture(PEER_TOPIC_CATEGORIES);
  }),
  getPeerMentoringRequests: vi.fn(async () =>
    structuredClone(peerMentoringRequestsFixture()),
  ),
  createPeerMentoringRequest: vi.fn(async (input) =>
    structuredClone(addPeerMentoringRequestFixture(input)),
  ),
}));

let interests: string[] = [];
vi.mock("@/lib/client/student-profile-completion", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/client/student-profile-completion")
  >()),
  getStudentProfileCompletion: vi.fn(async () => ({
    topics: interests,
    subtopics: [],
    goal: "",
    completed: true,
    skipped: false,
  })),
}));

const replace = vi.fn();
let search = "";
vi.mock("@/lib/client/training", async () => {
  const { TrainingState } = await import("@/interfaces/training");
  return {
    getStudentTraining: vi.fn(async () => ({
      state: TrainingState.NotAvailable,
    })),
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/student/peer-mentoring",
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(search),
}));

beforeEach(() => {
  interests = [];
  gate.state = PeerMentorGateState.Hidden;
  search = "";
  replace.mockClear();
  resetPeerMentoringFixtures();
});

async function mentorCard(name: string) {
  const recommended = await screen.findByRole("region", {
    name: /Sana önerilenler/,
  });
  return within(recommended).findByRole("article", { name });
}

describe("PeerMentoringView › Keşfet", () => {
  it("recommends the mentors with a reason and lists the rest under Tüm mentorlar", async () => {
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    const deniz = await mentorCard("Deniz Kaya");
    expect(
      within(deniz).getByText("Bilgisayar Mühendisliği · 4. sınıf"),
    ).toBeVisible();
    expect(within(deniz).getByText("Neden önerildi")).toBeVisible();
    expect(within(deniz).getByText("Bu derste güçlü: CENG 242")).toBeVisible();
    expect(
      within(deniz).getByRole("link", {
        name: "Profili gör ve talep gönder, Deniz Kaya",
      }),
    ).toHaveAttribute("href", "/student/peer-mentoring/mentors/fixture-peer-1");

    const all = screen.getByRole("region", { name: "Tüm mentorlar" });
    expect(
      within(all).getByRole("heading", { name: "Zeynep Arslan" }),
    ).toBeVisible();
    expect(within(all).getByText("Psikoloji · 3. sınıf")).toBeVisible();
    expect(
      within(all).getByRole("link", { name: "Profili gör, Zeynep Arslan" }),
    ).toHaveAttribute("href", "/student/peer-mentoring/mentors/fixture-peer-4");
    expect(within(all).queryByRole("button", { name: /^\+/ })).toBeNull();
  });

  it("shows the mentors but says requests are not open while the coordinator keeps them closed", async () => {
    const { getPeerRequestWindow } =
      await import("@/lib/client/peer-mentoring");
    vi.mocked(getPeerRequestWindow).mockResolvedValueOnce({ open: false });
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    const deniz = await mentorCard("Deniz Kaya");
    expect(
      await within(deniz).findByText("Talepler henüz açılmadı"),
    ).toBeVisible();
    expect(
      screen.getByText(/Programında mentorluk talepleri henüz açılmadı/),
    ).toBeVisible();
  });

  it("shows first two tags and expands and collapses extra tags per mentor row", async () => {
    const { getPeerMentors } = await import("@/lib/client/peer-mentoring");
    const base = await getPeerMentors({ category: null, query: "" });
    const zeynep = base.find((mentor) => mentor.mentorId === "fixture-peer-4");
    if (!zeynep) throw new Error("fixture mentor missing");
    vi.mocked(getPeerMentors).mockResolvedValueOnce([
      ...base.map((mentor) =>
        mentor.mentorId === "fixture-peer-4"
          ? {
              ...mentor,
              categories: [
                PeerTopicCategory.CampusLife,
                PeerTopicCategory.PersonalProfessional,
                PeerTopicCategory.CareerInternship,
                PeerTopicCategory.International,
              ],
            }
          : mentor,
      ),
      {
        ...zeynep,
        mentorId: "fixture-peer-5",
        fullName: "Barış Çelik",
        categories: [
          PeerTopicCategory.Entrepreneurship,
          PeerTopicCategory.AcademicDevelopment,
          PeerTopicCategory.TechnicalDigital,
        ],
      },
      {
        ...zeynep,
        mentorId: "fixture-peer-6",
        fullName: "Seda Yurt",
        categories: [
          PeerTopicCategory.ResearchAcademicCareer,
          PeerTopicCategory.CampusLife,
        ],
      },
    ]);

    const user = userEvent.setup();
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    const all = await screen.findByRole("region", { name: "Tüm mentorlar" });
    const zeynepRow = (
      await within(all).findByRole("heading", { name: "Zeynep Arslan" })
    ).closest("li");
    const barisRow = within(all)
      .getByRole("heading", { name: "Barış Çelik" })
      .closest("li");
    const sedaRow = within(all)
      .getByRole("heading", { name: "Seda Yurt" })
      .closest("li");
    if (!zeynepRow || !barisRow || !sedaRow) {
      throw new Error("mentor rows missing");
    }

    // Mentor with <= 2 categories shows all tags and no toggle button.
    expect(
      within(sedaRow).getByText("Araştırma ve Akademik Kariyer"),
    ).toBeVisible();
    expect(
      within(sedaRow).getByText("Üniversite ve Kampüs Yaşamı"),
    ).toBeVisible();
    expect(within(sedaRow).queryByRole("button")).toBeNull();

    // Mentor with 4 categories shows first 2 and a +2 toggle button.
    expect(
      within(zeynepRow).getByText("Üniversite ve Kampüs Yaşamı"),
    ).toBeVisible();
    expect(
      within(zeynepRow).getByText("Kişisel ve Profesyonel Beceriler"),
    ).toBeVisible();
    expect(within(zeynepRow).queryByText("Kariyer ve Staj")).toBeNull();
    expect(within(zeynepRow).queryByText("Uluslararası Fırsatlar")).toBeNull();

    const zeynepToggle = within(zeynepRow).getByRole("button", {
      name: "+2 etiket daha göster, Zeynep Arslan",
    });
    expect(zeynepToggle).toHaveAttribute("aria-expanded", "false");
    const controlsId = zeynepToggle.getAttribute("aria-controls");
    expect(controlsId).toBeTruthy();
    const controlled = controlsId ? document.getElementById(controlsId) : null;
    if (!controlled) throw new Error("controlled tags container missing");
    expect(controlled).toBeInTheDocument();

    // Expanding Zeynep reveals all 4 tags inside the controlled container without expanding Barış.
    await user.click(zeynepToggle);
    expect(within(controlled).getByText("Kariyer ve Staj")).toBeVisible();
    expect(
      within(controlled).getByText("Uluslararası Fırsatlar"),
    ).toBeVisible();
    const zeynepCollapse = within(zeynepRow).getByRole("button", {
      name: "Daha az göster, Zeynep Arslan",
    });
    expect(zeynepCollapse).toHaveAttribute("aria-expanded", "true");

    const barisToggle = within(barisRow).getByRole("button", {
      name: "+1 etiket daha göster, Barış Çelik",
    });
    expect(barisToggle).toHaveAttribute("aria-expanded", "false");
    expect(
      within(barisRow).queryByText("Teknik ve Dijital Beceriler"),
    ).toBeNull();

    // Clicking again collapses back to the first 2 tags.
    await user.click(zeynepCollapse);
    expect(within(zeynepRow).queryByText("Kariyer ve Staj")).toBeNull();
    expect(within(zeynepRow).queryByText("Uluslararası Fırsatlar")).toBeNull();
    expect(
      within(zeynepRow).getByRole("button", {
        name: "+2 etiket daha göster, Zeynep Arslan",
      }),
    ).toHaveAttribute("aria-expanded", "false");

    // Keyboard activation (Enter and Space) toggles tags.
    barisToggle.focus();
    await user.keyboard("{Enter}");
    expect(
      within(barisRow).getByText("Teknik ve Dijital Beceriler"),
    ).toBeVisible();
    expect(
      within(barisRow).getByRole("button", {
        name: "Daha az göster, Barış Çelik",
      }),
    ).toHaveAttribute("aria-expanded", "true");
    await user.keyboard(" ");
    expect(
      within(barisRow).queryByText("Teknik ve Dijital Beceriler"),
    ).toBeNull();
  });

  it("renders English singular and plural expand labels for extra mentor tags", async () => {
    const { getPeerMentors } = await import("@/lib/client/peer-mentoring");
    const base = await getPeerMentors({ category: null, query: "" });
    const zeynep = base.find((mentor) => mentor.mentorId === "fixture-peer-4");
    if (!zeynep) throw new Error("fixture mentor missing");
    vi.mocked(getPeerMentors).mockResolvedValueOnce([
      ...base.map((mentor) =>
        mentor.mentorId === "fixture-peer-4"
          ? {
              ...mentor,
              categories: [
                PeerTopicCategory.CampusLife,
                PeerTopicCategory.PersonalProfessional,
                PeerTopicCategory.CareerInternship,
                PeerTopicCategory.International,
              ],
            }
          : mentor,
      ),
      {
        ...zeynep,
        mentorId: "fixture-peer-5",
        fullName: "Barış Çelik",
        categories: [
          PeerTopicCategory.Entrepreneurship,
          PeerTopicCategory.AcademicDevelopment,
          PeerTopicCategory.TechnicalDigital,
        ],
      },
    ]);

    const user = userEvent.setup();
    renderWithQueryClient(
      <InLocale locale="en">
        <PeerMentoringView topicNames={peerTopicNames()} />
      </InLocale>,
    );
    const all = await screen.findByRole("region", { name: "All mentors" });
    const zeynepToggle = await within(all).findByRole("button", {
      name: "+2 more tags, Zeynep Arslan",
    });
    expect(
      within(all).getByRole("button", { name: "+1 more tag, Barış Çelik" }),
    ).toHaveAttribute("aria-expanded", "false");

    await user.click(zeynepToggle);
    expect(
      within(all).getByRole("button", { name: "Show less, Zeynep Arslan" }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("offers the match questions above the search", () => {
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    expect(
      screen.getByRole("link", { name: "Bana uygun mentoru bul" }),
    ).toHaveAttribute("href", "/student/peer-mentoring/match");
  });

  it("marks a recommended mentor who holds the training badge", async () => {
    const { getPeerMentors } = await import("@/lib/client/peer-mentoring");
    const mentors = await getPeerMentors({ category: null, query: "" });
    vi.mocked(getPeerMentors).mockResolvedValueOnce(
      mentors.map((mentor) =>
        mentor.fullName === "Deniz Kaya"
          ? {
              ...mentor,
              badges: [
                {
                  code: BadgeCode.PeerMentor,
                  kind: BadgeKind.Gate,
                  programId: null,
                  awardedAt: "2026-10-01T10:00:00+03:00",
                },
              ],
            }
          : mentor,
      ),
    );
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    expect(
      within(await mentorCard("Deniz Kaya")).getByText("Eğitim rozeti"),
    ).toBeVisible();
    expect(
      within(await mentorCard("Elif Şahin")).queryByText("Eğitim rozeti"),
    ).toBeNull();
  });

  it("shows where a mentor meets face to face, on the card and in the list", async () => {
    const { getPeerMentors } = await import("@/lib/client/peer-mentoring");
    const mentors = await getPeerMentors({ category: null, query: "" });
    const listed = mentors.map((mentor) => ({
      ...mentor,
      meetingPlace:
        mentor.fullName === "Elif Şahin" ? null : " Kütüphane, 2. kat ",
    }));
    vi.mocked(getPeerMentors).mockResolvedValueOnce(listed);
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    expect(
      within(await mentorCard("Deniz Kaya")).getByText(
        "Yüz yüze · Kütüphane, 2. kat",
      ),
    ).toBeVisible();
    // Elif meets online only.
    expect(
      within(await mentorCard("Elif Şahin")).queryByText(/Yüz yüze/),
    ).toBeNull();
    const all = screen.getByRole("region", { name: /Tüm mentorlar/ });
    expect(
      within(all).getAllByText("Yüz yüze · Kütüphane, 2. kat").length,
    ).toBeGreaterThan(0);
  });

  it("has no red Primary on the mentor cards or rows", async () => {
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");
    expect(primaryButtons()).toHaveLength(0);
  });

  it("adds the student's matching interests to Neden önerildi", async () => {
    interests = [
      PeerTopicCategory.TechnicalDigital,
      PeerTopicCategory.CampusLife,
    ];
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    const card = await mentorCard("Deniz Kaya");
    expect(
      await within(card).findByText(
        "İlgi alanlarınla eşleşiyor: Teknik ve Dijital Beceriler",
      ),
    ).toBeVisible();
    expect(within(card).getByText("Aynı bölüm")).toBeVisible();
    const elif = await mentorCard("Elif Şahin");
    expect(within(elif).queryByText(/İlgi alanlarınla eşleşiyor/)).toBeNull();
  });

  it("says why a request can't be sent to a mentor already asked or with no places", async () => {
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    const elif = await mentorCard("Elif Şahin");
    expect(
      await within(elif).findByText("Talebin yanıt bekliyor"),
    ).toBeVisible();
    expect(
      within(elif).getByRole("link", { name: "Profili gör, Elif Şahin" }),
    ).toBeVisible();
    const mert = await mentorCard("Mert Aydın");
    expect(
      within(mert).getByText("Kapasitesi dolu · yeni talep almıyor"),
    ).toBeVisible();
  });

  it("doesn't offer a request to the student's current mentor", async () => {
    const { getPeerMentoringRequests } =
      await import("@/lib/client/peer-mentoring");
    const [elif] = peerMentoringRequestsFixture();
    if (!elif) throw new Error("fixture request missing");
    vi.mocked(getPeerMentoringRequests).mockResolvedValueOnce([
      {
        ...elif,
        mentor: {
          userId: "fixture-peer-1",
          fullName: "Deniz Kaya",
          department: "Bilgisayar Mühendisliği",
        },
        status: MentorshipRequestStatus.Accepted,
      },
    ]);
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    const deniz = await mentorCard("Deniz Kaya");
    expect(await within(deniz).findByText("Zaten mentorun")).toBeVisible();
    expect(
      within(deniz).getByRole("link", { name: "Profili gör, Deniz Kaya" }),
    ).toBeVisible();
  });

  it("filters by the Kategori dropdown and by text", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");

    const categorySelect = screen.getByRole("combobox", { name: "Kategori" });
    await user.selectOptions(categorySelect, "Uluslararası Fırsatlar");
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Deniz Kaya" })).toBeNull(),
    );
    // While filtering, every match is a search result.
    expect(
      screen.queryByRole("region", { name: /Sana önerilenler/ }),
    ).toBeNull();
    expect(screen.getByRole("heading", { name: "Elif Şahin" })).toBeVisible();

    await user.selectOptions(categorySelect, "");
    expect(categorySelect).toHaveValue("");
    await user.type(
      screen.getByPlaceholderText("Mentor veya konu ara"),
      "psikoloji",
    );
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Deniz Kaya" })).toBeNull(),
    );
    expect(
      screen.getByRole("heading", { name: "Zeynep Arslan" }),
    ).toBeVisible();

    await user.type(screen.getByPlaceholderText("Mentor veya konu ara"), "xyz");
    expect(
      await screen.findByText("Bu filtrelere uyan akran mentoru yok."),
    ).toBeVisible();
  });

  it.each([
    ["a category in Turkish", "girişimcilik", "Mert Aydın"],
    ["a category in English, with a capital I", "INTERNATIONAL", "Elif Şahin"],
    [
      "a sub-topic in Turkish, without its dotless letter",
      "cv hazirlama",
      "Deniz Kaya",
    ],
    ["a sub-topic in English", "student clubs", "Zeynep Arslan"],
  ])("finds mentors by %s", async (_what, text, name) => {
    const { getPeerMentors } = await import("@/lib/client/peer-mentoring");
    vi.mocked(getPeerMentors).mockClear();
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");

    await user.type(screen.getByRole("searchbox"), text);
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: /Sana önerilenler/ }),
      ).toBeNull(),
    );
    const all = screen.getByRole("region", { name: "Tüm mentorlar" });
    expect(within(all).getByRole("heading", { name })).toBeVisible();
    expect(within(all).getByText("1 mentor")).toBeVisible();
    // The browser searches the list it has.
    expect(getPeerMentors).toHaveBeenCalledTimes(1);
  });

  it("clears every filter at once, with the focus on the search box", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");
    expect(screen.queryByRole("button", { name: "Temizle" })).toBeNull();

    await user.type(screen.getByRole("searchbox"), "elif");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kategori" }),
      "Uluslararası Fırsatlar",
    );
    await user.click(
      screen.getByRole("button", { name: "Bu hafta boş saati olanlar" }),
    );
    await user.click(screen.getByRole("button", { name: "Temizle" }));

    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("searchbox")).toHaveFocus();
    expect(screen.getByRole("combobox", { name: "Kategori" })).toHaveValue("");
    expect(
      screen.getByRole("button", { name: "Bu hafta boş saati olanlar" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("button", { name: "Temizle" })).toBeNull();
    expect(await mentorCard("Deniz Kaya")).toBeVisible();
  });

  it("recommends the mentor who shares most interests first", async () => {
    interests = [
      PeerTopicCategory.International,
      PeerTopicCategory.AcademicDevelopment,
    ];
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    const elif = await mentorCard("Elif Şahin");
    await within(elif).findByText(/İlgi alanlarınla eşleşiyor/);
    const recommended = screen.getByRole("region", {
      name: /Sana önerilenler/,
    });
    expect(within(recommended).getAllByRole("article")[0]).toHaveAccessibleName(
      "Elif Şahin",
    );
  });

  it("has no category chip row: search and the Kategori dropdown are the filters", async () => {
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");

    expect(
      screen.getByRole("searchbox", { name: "Mentor veya konu ara" }),
    ).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Kategori" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Tümü" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /^Kariyer ve Staj/ }),
    ).toBeNull();
  });

  it("leaves the categories no mentor offers out of the Kategori dropdown", async () => {
    const { getPeerMentorCounts } = await import("@/lib/client/peer-mentoring");
    vi.mocked(getPeerMentorCounts).mockResolvedValueOnce([
      { category: PeerTopicCategory.CareerInternship, mentorCount: 2 },
      { category: PeerTopicCategory.International, mentorCount: 0 },
    ]);
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    const categorySelect = screen.getByRole("combobox", { name: "Kategori" });

    expect(
      await within(categorySelect).findByRole("option", {
        name: "Kariyer ve Staj",
      }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(categorySelect).queryByRole("option", {
          name: "Uluslararası Fırsatlar",
        }),
      ).toBeNull(),
    );
  });

  it("offers every category in the dropdown when the counts can't be read", async () => {
    const { getPeerMentorCounts } = await import("@/lib/client/peer-mentoring");
    vi.mocked(getPeerMentorCounts).mockRejectedValueOnce(new Error("down"));
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");

    const categorySelect = screen.getByRole("combobox", { name: "Kategori" });
    expect(
      within(categorySelect).getByRole("option", {
        name: "Uluslararası Fırsatlar",
      }),
    ).toBeInTheDocument();
  });

  it("filters by a sub-topic and by a free slot this week", async () => {
    const user = userEvent.setup();
    const { getPeerMentors } = await import("@/lib/client/peer-mentoring");
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");

    expect(screen.queryByRole("combobox", { name: "Alt konu" })).toBeNull();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kategori" }),
      "Uluslararası Fırsatlar",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Alt konu" }),
      "Değişim Programları",
    );
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Deniz Kaya" })).toBeNull(),
    );
    expect(screen.getByRole("heading", { name: "Elif Şahin" })).toBeVisible();
    expect(vi.mocked(getPeerMentors)).toHaveBeenLastCalledWith(
      expect.objectContaining({ subTopic: "fixture-exchange" }),
    );

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kategori" }),
      "",
    );
    expect(screen.queryByRole("combobox", { name: "Alt konu" })).toBeNull();
    const thisWeek = screen.getByRole("button", {
      name: "Bu hafta boş saati olanlar",
    });
    await user.click(thisWeek);
    expect(thisWeek).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Elif Şahin" })).toBeNull(),
    );
    const all = screen.getByRole("region", { name: "Tüm mentorlar" });
    expect(
      within(all).getByRole("heading", { name: "Deniz Kaya" }),
    ).toBeVisible();
    expect(within(all).getAllByText("Bu hafta boş saati var")).toHaveLength(2);
  });

  it("offers only the chosen category's sub-topics and drops one that no longer applies", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    await mentorCard("Deniz Kaya");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kategori" }),
      "Kariyer ve Staj",
    );
    const subTopic = screen.getByRole("combobox", { name: "Alt konu" });
    await user.selectOptions(subTopic, "CV Hazırlama");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kategori" }),
      "Uluslararası Fırsatlar",
    );

    expect(subTopic).toHaveValue("");
    expect(
      within(subTopic)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "Alt konu",
      "Değişim Programları",
      "Yurt Dışında Staj",
      "Yurt Dışında Yüksek Lisans",
      "Dil Sınavları",
      "Uluslararası Burslar",
    ]);
  });
});

describe("PeerMentoringView › program categories", () => {
  it("says the program has no active category yet instead of 'no mentors'", async () => {
    const { getPeerCategories } = await import("@/lib/client/peer-mentoring");
    const { getPeerMentors } = await import("@/lib/client/peer-mentoring");
    vi.mocked(getPeerCategories).mockResolvedValueOnce([]);
    vi.mocked(getPeerMentors).mockResolvedValueOnce([]);
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    expect(
      await screen.findByText(
        "Programında henüz etkin akran mentörlüğü kategorisi yok.",
      ),
    ).toBeInTheDocument();
  });

  it("offers only the program's active categories as filters", async () => {
    const { PeerTopicCategory } = await import("@/interfaces/peer-mentoring");
    const { getPeerCategories } = await import("@/lib/client/peer-mentoring");
    vi.mocked(getPeerCategories).mockResolvedValueOnce([
      PeerTopicCategory.CareerInternship,
    ]);
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    const categorySelect = screen.getByRole("combobox", { name: "Kategori" });

    expect(
      await within(categorySelect).findByRole("option", {
        name: "Kariyer ve Staj",
      }),
    ).toBeInTheDocument();
    expect(
      within(categorySelect).queryByRole("option", {
        name: "Uluslararası Fırsatlar",
      }),
    ).not.toBeInTheDocument();
  });
});

describe("PeerMentoringView › switch", () => {
  it("shows only Mentorluk Al to a student who is neither in İŞKUR nor a peer mentor", async () => {
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    expect(screen.getByRole("tab", { name: "Keşfet" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Mentorluk Ver" })).toBeNull();
  });

  it("opens Aldığım mentorluklar from a ?tab=mine link, and Keşfet drops the parameter again", async () => {
    search = "tab=mine";
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    expect(
      screen.getByRole("tab", { name: /^Aldığım mentorluklar/ }),
    ).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("tab", { name: "Keşfet" }));
    expect(replace).toHaveBeenCalledWith("/student/peer-mentoring", {
      scroll: false,
    });
  });

  it("Başka mentor bul opens a fresh Keşfet, without the old filters, with the search box focused", async () => {
    const { getPeerMentoringRequests } =
      await import("@/lib/client/peer-mentoring");
    const [elif] = peerMentoringRequestsFixture();
    if (!elif) throw new Error("fixture request missing");
    vi.mocked(getPeerMentoringRequests).mockResolvedValue([
      { ...elif, status: MentorshipRequestStatus.Withdrawn },
    ]);
    const user = userEvent.setup();
    const view = renderWithQueryClient(
      <PeerMentoringView topicNames={peerTopicNames()} />,
    );
    await mentorCard("Deniz Kaya");
    const searchBox = () =>
      screen.getByRole("searchbox", { name: "Mentor veya konu ara" });
    await user.type(searchBox(), "psikoloji");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kategori" }),
      "Uluslararası Fırsatlar",
    );

    search = "tab=mine";
    view.rerender(<PeerMentoringView topicNames={peerTopicNames()} />);
    const history = await screen.findByRole("region", { name: /Geçmiş/ });
    await user.click(
      within(history).getByRole("button", { name: "Başka mentor bul" }),
    );
    expect(replace).toHaveBeenLastCalledWith("/student/peer-mentoring", {
      scroll: false,
    });

    search = "";
    view.rerender(<PeerMentoringView topicNames={peerTopicNames()} />);
    expect(screen.getByRole("tab", { name: "Keşfet" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await waitFor(() => expect(searchBox()).toHaveFocus());
    expect(searchBox()).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Kategori" })).toHaveValue("");
    vi.mocked(getPeerMentoringRequests).mockImplementation(async () =>
      structuredClone(peerMentoringRequestsFixture()),
    );
  });

  it("answers a Mentorluk Ver link from such a student with Mentorluk Al", async () => {
    search = "as=MENTOR";
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    expect(await mentorCard("Deniz Kaya")).toBeVisible();
  });

  it("offers Mentorluk Ver to an İŞKUR student without the badge, with the tour anchor on it", async () => {
    gate.state = PeerMentorGateState.NoBadge;
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);

    const give = screen.getByRole("button", { name: "Mentorluk Ver" });
    expect(give).toHaveAttribute("data-tour", "peer-mentoring-give-toggle");
    await user.click(give);
    expect(replace).toHaveBeenCalledWith("/student/peer-mentoring?as=MENTOR", {
      scroll: false,
    });

    search = "as=MENTOR";
    renderWithQueryClient(<PeerMentoringView topicNames={peerTopicNames()} />);
    expect(
      screen.getByRole("heading", {
        name: "Mentor olmak için önce eğitimi tamamla",
      }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Eğitime Git" })).toBeDisabled();
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <PeerMentoringView topicNames={peerTopicNames()} />
      </InLocale>,
    );
    expect(screen.getByRole("tab", { name: "Discover" })).toBeVisible();
    expect(
      await screen.findByRole("link", {
        name: "View profile and send a request, Deniz Kaya",
      }),
    ).toBeVisible();
    expect(
      screen.getAllByText("Careers and internships").length,
    ).toBeGreaterThan(0);
  });
});
