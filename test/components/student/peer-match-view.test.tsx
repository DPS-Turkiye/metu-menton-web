import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeerMatchView } from "@/components/student/peer-match-view";
import {
  PeerTopicCategory,
  PeerTopicLevel,
  type PeerMentorMatches,
} from "@/interfaces/peer-mentoring";
import { getPeerCategories, getPeerMatches } from "@/lib/client/peer-mentoring";
import { getStudentProfileCompletion } from "@/lib/client/student-profile-completion";
import { PEER_MENTORS_FIXTURE } from "@test/fixtures/peer-mentoring";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerRequestWindow: vi.fn(async () => ({ open: true })),
  getPeerCategories: vi.fn(),
  getPeerMatches: vi.fn(),
  getPeerMentoringRequests: vi.fn(async () => []),
}));
let interests: { topics: PeerTopicCategory[]; subtopics: string[] };
vi.mock("@/lib/client/student-profile-completion", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/client/student-profile-completion")
  >()),
  getStudentProfileCompletion: vi.fn(),
}));

const push = vi.fn<(href: string) => void>();
let search = "";
vi.mock("next/navigation", () => ({
  usePathname: () => "/student/peer-mentoring/match",
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(search),
}));

function mentorAt(index: number) {
  const mentor = PEER_MENTORS_FIXTURE[index];
  if (!mentor) throw new Error("fixture mentor missing");
  return mentor;
}

const DENIZ = mentorAt(0);
const ELIF = mentorAt(1);

const TWO_MATCHES: PeerMentorMatches = {
  total: 2,
  mentors: [
    {
      mentor: { ...DENIZ, recommendationReasons: ["Aynı bölüm"] },
      subTopics: ["fixture-cv"],
      level: PeerTopicLevel.Advanced,
    },
    {
      mentor: { ...ELIF, recommendationReasons: [], availableThisWeek: false },
      subTopics: [],
      level: PeerTopicLevel.Basic,
    },
  ],
  otherTopics: [{ category: PeerTopicCategory.CampusLife, mentorCount: 17 }],
};

const RESULTS = "topic=CAREER_INTERNSHIP&sub=fixture-cv&when=week";

beforeEach(() => {
  vi.clearAllMocks();
  search = "";
  interests = { topics: [], subtopics: [] };
  vi.mocked(getPeerCategories).mockResolvedValue(
    Object.values(PeerTopicCategory),
  );
  vi.mocked(getPeerMatches).mockResolvedValue(TWO_MATCHES);
  vi.mocked(getStudentProfileCompletion).mockImplementation(async () => ({
    ...interests,
    goal: "",
    completed: true,
    skipped: false,
  }));
});

describe("PeerMatchView › the questions", () => {
  it("asks topic and time, and opens the results with every answer in the link", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMatchView />);

    const topics = await screen.findByRole("radiogroup", {
      name: "Hangi konuda destek arıyorsun?",
    });
    expect(within(topics).getAllByRole("radio")).toHaveLength(8);
    await user.click(
      within(topics).getByRole("radio", { name: "Kariyer ve Staj" }),
    );
    await user.click(screen.getByRole("button", { name: "CV Hazırlama" }));
    await user.click(screen.getByRole("button", { name: "Devam" }));

    expect(
      screen.getByRole("heading", { name: "Ne zaman görüşmek istersin?" }),
    ).toHaveFocus();
    const when = screen.getByRole("radiogroup", {
      name: "Ne zaman görüşmek istersin?",
    });
    expect(
      within(when).getByRole("radio", { name: "Acelem yok" }),
    ).toBeChecked();
    await user.click(within(when).getByRole("radio", { name: "Bu hafta" }));
    await user.click(screen.getByRole("button", { name: "Mentorları göster" }));

    expect(push).toHaveBeenCalledWith(
      `/student/peer-mentoring/match?${RESULTS}`,
    );
    expect(getPeerMatches).not.toHaveBeenCalled();
  });

  it("says a topic is needed and stays on the question", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMatchView />);

    await screen.findByRole("radiogroup");
    await user.click(screen.getByRole("button", { name: "Devam" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Devam etmek için bir konu seç.",
    );
    await user.click(screen.getByRole("radio", { name: "Kariyer ve Staj" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("starts from the student's saved interests and says so", async () => {
    interests = {
      topics: [PeerTopicCategory.CareerInternship],
      subtopics: ["fixture-cv", "fixture-clubs"],
    };
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMatchView />);

    expect(
      await screen.findByRole("radio", { name: "Kariyer ve Staj" }),
    ).toBeChecked();
    expect(
      screen.getByText(/Profilindeki ilgi alanlarına göre seçtik/),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "CV Hazırlama", pressed: true }),
    ).toBeVisible();

    await user.click(
      screen.getByRole("radio", { name: "Üniversite ve Kampüs Yaşamı" }),
    );
    expect(
      screen.queryByText(/Profilindeki ilgi alanlarına göre seçtik/),
    ).toBeNull();
    expect(
      screen.getByRole("button", {
        name: "Öğrenci Toplulukları",
        pressed: true,
      }),
    ).toBeVisible();
  });

  it("works with the keyboard alone and goes back without losing an answer", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMatchView />);

    (await screen.findByRole("radio", { name: "Kariyer ve Staj" })).focus();
    await user.keyboard(" {Enter}");
    expect(
      screen.getByRole("heading", { name: "Ne zaman görüşmek istersin?" }),
    ).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Geri" }));

    expect(
      screen.getByRole("heading", { name: "Hangi konuda destek arıyorsun?" }),
    ).toHaveFocus();
    expect(
      screen.getByRole("radio", { name: "Kariyer ve Staj" }),
    ).toBeChecked();
    expect(screen.queryByRole("button", { name: "Geri" })).toBeNull();
  });

  it("says when the program has no topic turned on", async () => {
    vi.mocked(getPeerCategories).mockResolvedValue([]);
    renderWithQueryClient(<PeerMatchView />);

    expect(
      await screen.findByText(
        "Programında henüz etkin akran mentörlüğü kategorisi yok.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Devam" })).toBeNull();
  });

  it("still asks when the saved interests can't be read", async () => {
    vi.mocked(getStudentProfileCompletion).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<PeerMatchView />);

    expect(await screen.findByRole("radiogroup")).toBeVisible();
  });
});

describe("PeerMatchView › the results", () => {
  beforeEach(() => {
    search = RESULTS;
  });

  it("lists the mentors in the backend's order with true reasons and keeps the answers in their links", async () => {
    renderWithQueryClient(<PeerMatchView />);

    expect(
      await screen.findByRole("heading", { name: "2 mentor bulundu" }),
    ).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("2 mentor bulundu");
    expect(getPeerMatches).toHaveBeenCalledWith({
      topic: PeerTopicCategory.CareerInternship,
      subTopics: ["fixture-cv"],
      thisWeek: true,
    });
    const cards = screen.getAllByRole("article");
    expect(cards.map((card) => card.getAttribute("aria-label"))).toEqual([
      "Deniz Kaya",
      "Elif Şahin",
    ]);
    const deniz = within(screen.getByRole("article", { name: "Deniz Kaya" }));
    expect(
      deniz.getByText("Seçtiğin alt konularda yardımcı oluyor: CV Hazırlama"),
    ).toBeVisible();
    expect(
      deniz.getByText("Bu konudaki düzeyi: İleri (kendi belirttiği)"),
    ).toBeVisible();
    expect(deniz.getByText("Aynı bölüm")).toBeVisible();
    expect(
      deniz.getByRole("link", {
        name: "Profili gör ve talep gönder, Deniz Kaya",
      }),
    ).toHaveAttribute(
      "href",
      `/student/peer-mentoring/mentors/fixture-peer-1?${RESULTS}`,
    );
    const elif = within(screen.getByRole("article", { name: "Elif Şahin" }));
    expect(
      elif.getByText("Kariyer ve Staj konusunda mentorluk yapıyor"),
    ).toBeVisible();
    expect(elif.queryByText(/düzeyi/)).toBeNull();
    expect(elif.getByText("Bu hafta boş saati yok")).toBeVisible();
  });

  it("offers other topics and the whole list beside a short result", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<PeerMatchView />);

    await user.click(
      await screen.findByRole("button", {
        name: "Üniversite ve Kampüs Yaşamı · 17 mentor",
      }),
    );
    expect(push).toHaveBeenCalledWith(
      "/student/peer-mentoring/match?topic=CAMPUS_LIFE&when=week",
    );
    expect(
      screen.getByRole("link", { name: "Tüm mentorları gör" }),
    ).toHaveAttribute("href", "/student/peer-mentoring");
  });

  it("says when nobody on the list has a free hour this week", async () => {
    vi.mocked(getPeerMatches).mockResolvedValue({
      ...TWO_MATCHES,
      mentors: TWO_MATCHES.mentors.map((match) => ({
        ...match,
        mentor: { ...match.mentor, availableThisWeek: false },
      })),
    });
    renderWithQueryClient(<PeerMatchView />);

    expect(
      await screen.findByText(/7 günde boş saati görünmüyor/),
    ).toBeVisible();
    expect(screen.getByText(/^Sıralama: seçtiğin alt konular/)).toBeVisible();
  });

  it("says one mentor was found, without an order, and that nobody lists the asked sub-topic", async () => {
    vi.mocked(getPeerMatches).mockResolvedValue({
      ...TWO_MATCHES,
      total: 1,
      mentors: TWO_MATCHES.mentors.slice(1),
    });
    renderWithQueryClient(<PeerMatchView />);

    expect(
      await screen.findByRole("heading", { name: "1 mentor bulundu" }),
    ).toBeVisible();
    expect(
      screen.getByText(/Seçtiğin alt konuları ekleyen mentor yok/),
    ).toBeVisible();
    expect(screen.queryByText(/^Sıralama/)).toBeNull();
    expect(screen.queryByText(/7 günde boş saati görünmüyor/)).toBeNull();
  });

  it("says requests are not open yet on every result while the coordinator keeps them closed", async () => {
    const { getPeerRequestWindow } =
      await import("@/lib/client/peer-mentoring");
    vi.mocked(getPeerRequestWindow).mockResolvedValueOnce({ open: false });
    renderWithQueryClient(<PeerMatchView />);

    expect(await screen.findAllByText("Talepler henüz açılmadı")).toHaveLength(
      2,
    );
    expect(
      screen.getByText(/Programında mentorluk talepleri henüz açılmadı/),
    ).toBeVisible();
  });

  it("says nobody was found instead of filling the list", async () => {
    vi.mocked(getPeerMatches).mockResolvedValue({
      ...TWO_MATCHES,
      total: 0,
      mentors: [],
    });
    renderWithQueryClient(<PeerMatchView />);

    expect(
      await screen.findByText("Bu konuda şu an önerebileceğimiz mentor yok"),
    ).toBeVisible();
    expect(screen.queryByRole("article")).toBeNull();
    expect(
      screen.getByRole("button", {
        name: "Üniversite ve Kampüs Yaşamı · 17 mentor",
      }),
    ).toBeVisible();
  });

  it("says when only the best of more mentors are shown, and offers no other topic", async () => {
    vi.mocked(getPeerMatches).mockResolvedValue({ ...TWO_MATCHES, total: 9 });
    renderWithQueryClient(<PeerMatchView />);

    expect(
      await screen.findByRole("heading", { name: "9 mentor bulundu" }),
    ).toBeVisible();
    expect(screen.getByText("Sana en uygun 2 tanesi")).toBeVisible();
    expect(screen.queryByText("Mentoru olan diğer konular")).toBeNull();
  });

  it("goes back to the questions with the answers still filled in", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithQueryClient(<PeerMatchView />);

    await user.click(
      await screen.findByRole("button", { name: "Cevapları değiştir" }),
    );
    expect(push).toHaveBeenCalledWith("/student/peer-mentoring/match");
    search = "";
    rerender(<PeerMatchView />);

    expect(
      await screen.findByRole("radio", { name: "Kariyer ve Staj" }),
    ).toBeChecked();
    expect(
      screen.getByRole("button", { name: "CV Hazırlama", pressed: true }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Hangi konuda destek arıyorsun?" }),
    ).toHaveFocus();
  });

  it("says when the mentors can't be read", async () => {
    vi.mocked(getPeerMatches).mockRejectedValue(new Error("Bağlantı yok"));
    renderWithQueryClient(<PeerMatchView />);

    expect(await screen.findByText(/Bağlantı yok/)).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByText("Tüm mentorları gör")).toBeNull(),
    );
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <PeerMatchView />
      </InLocale>,
    );
    expect(
      await screen.findByRole("heading", { name: "2 mentors found" }),
    ).toBeVisible();
    expect(
      screen.getByText("Level in this topic: Advanced (their own rating)"),
    ).toBeVisible();
  });
});
