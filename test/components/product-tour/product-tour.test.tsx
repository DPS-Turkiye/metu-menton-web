import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProductTour } from "@/components/product-tour/product-tour";
import { ProductTourReplayButton } from "@/components/product-tour/product-tour-replay-button";
import { TARGET_WAIT_MS } from "@/hooks/use-tour-target";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { ProgramFeature } from "@/interfaces/program";
import { IdentityKind, UserRole, type AppSession } from "@/interfaces/session";
import { Workspace } from "@/interfaces/workspace";
import { ClientApiError } from "@/lib/client/api";
import { getIskurTeamReveal } from "@/lib/client/iskur-onboarding";
import {
  getPeerMentorProfile,
  getReceivedPeerRequests,
} from "@/lib/client/peer-mentoring";
import { getMyProgramFeatures } from "@/lib/client/program-features";
import {
  readTourOutcome,
  writeTourOutcome,
  writeTourRun,
} from "@/lib/product-tour-storage";
import { TourOutcome, TourPhase, TourRole } from "@/types/product-tour";
import { reveal } from "@test/fixtures/iskur-onboarding";
import {
  peerMentorProfileFixture,
  receivedPeerRequest,
} from "@test/fixtures/peer-mentoring";
import {
  odtuSession,
  resetProductTour,
  seedTourStep,
} from "@test/fixtures/product-tour";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

let pathname = "/student";
/** A student while Office Hours is open to them: the appointment tour's case. */
function openOfficeHoursSession(overrides: Partial<AppSession> = {}) {
  return odtuSession({ officeHoursOpen: true, ...overrides });
}

let session: AppSession | null = openOfficeHoursSession();
const push = vi.fn<(href: string) => void>();

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => session,
  useSession: () => ({
    session,
    isLoading: false,
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));
vi.mock("@/lib/client/iskur-onboarding", () => ({
  getIskurTeamReveal: vi.fn(),
}));
vi.mock("@/lib/client/program-features", () => ({
  getMyProgramFeatures: vi.fn(),
}));
vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerMentorProfile: vi.fn(),
  getReceivedPeerRequests: vi.fn(),
}));

const ACADEMICIAN = odtuSession({
  userId: "academic-1",
  role: UserRole.Academician,
  institutionKinds: [IdentityKind.Academic],
});

function renderTour(workspace: Workspace, page: ReactNode = null) {
  return renderWithQueryClient(
    <InLocale locale="tr">
      {page}
      <ProductTour workspace={workspace} />
    </InLocale>,
  );
}

/** Lets the institution record arrive and the tour decide. */
async function flushQueries() {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

/**
 * Waits for the last call of a chain of dependent reads (session → mentor profile → requests), then lets its answer
 * land: one tick is not enough under load.
 */
async function settledAfter(call: () => void) {
  await waitFor(() => {
    call();
  });
  await flushQueries();
}

function stepCard() {
  return screen.getByRole("dialog", { name: /./ });
}

/** A peer mentor with a published profile and one request waiting for their answer. */
function mentorWithRequest() {
  session = openOfficeHoursSession({
    permissions: [UserRole.Mentee, UserRole.Mentor],
  });
  vi.mocked(getPeerMentorProfile).mockResolvedValue(peerMentorProfileFixture());
  vi.mocked(getReceivedPeerRequests).mockResolvedValue([
    receivedPeerRequest("r1", "Zeynep Kaya"),
  ]);
}

beforeEach(() => {
  resetProductTour();
  pathname = "/student";
  session = openOfficeHoursSession();
  push.mockReset();
  vi.mocked(getMyProgramFeatures)
    .mockReset()
    .mockResolvedValue([ProgramFeature.OfficeHours, ProgramFeature.Iskur]);
  // Not an İŞKUR intern: the backend has no reveal for them.
  vi.mocked(getIskurTeamReveal)
    .mockReset()
    .mockRejectedValue(new ClientApiError("Bulunamadı", 404));
  vi.mocked(getPeerMentorProfile).mockReset().mockResolvedValue(null);
  vi.mocked(getReceivedPeerRequests).mockReset().mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("ProductTour welcome", () => {
  it("opens by itself on a student's home page the first time", async () => {
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("dialog", {
        name: "İlk randevunu birlikte alalım",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Office Hours'a git")).toBeInTheDocument();
  });

  it("gives a peer mentor with a request waiting the answer-a-request tour", async () => {
    mentorWithRequest();
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("dialog", {
        name: "İlk mentorluk talebini yanıtlayalım",
      }),
    ).toBeInTheDocument();
  });

  it("opens no tour while Office Hours is closed to the student", async () => {
    session = odtuSession({ officeHoursOpen: false });
    renderTour(Workspace.OdtuStudent);
    await flushQueries();
    expect(getMyProgramFeatures).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens no Office Hours tour when the student's semester does not run it", async () => {
    vi.mocked(getMyProgramFeatures).mockResolvedValue([ProgramFeature.Iskur]);
    renderTour(Workspace.OdtuStudent);
    await flushQueries();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks for no mentor requests for a student without the badge", async () => {
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("dialog", {
        name: "İlk randevunu birlikte alalım",
      }),
    ).toBeInTheDocument();
    expect(getPeerMentorProfile).not.toHaveBeenCalled();
    expect(getReceivedPeerRequests).not.toHaveBeenCalled();
  });

  it("opens no request tour for a peer mentor with nothing to answer", async () => {
    session = odtuSession({ permissions: [UserRole.Mentee, UserRole.Mentor] });
    vi.mocked(getPeerMentorProfile).mockResolvedValue(
      peerMentorProfileFixture(),
    );
    vi.mocked(getReceivedPeerRequests).mockResolvedValue([
      receivedPeerRequest(
        "r1",
        "Zeynep Kaya",
        MentorshipRequestStatus.Accepted,
      ),
    ]);
    renderTour(Workspace.OdtuStudent);
    await settledAfter(() =>
      expect(getReceivedPeerRequests).toHaveBeenCalled(),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens no request tour before the peer mentor has published a profile", async () => {
    session = odtuSession({ permissions: [UserRole.Mentee, UserRole.Mentor] });
    renderTour(Workspace.OdtuStudent);
    await settledAfter(() => expect(getPeerMentorProfile).toHaveBeenCalled());
    expect(getReceivedPeerRequests).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps a request tour going after the request it pointed at was answered", async () => {
    session = odtuSession({ permissions: [UserRole.Mentee, UserRole.Mentor] });
    pathname = "/student/peer-mentoring";
    seedTourStep("student-1", TourRole.PeerMentor, 2);
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("heading", { name: "Talebi kabul et" }),
    ).toBeInTheDocument();
  });

  it("opens the academician tour on the academician home without asking for student data", async () => {
    session = ACADEMICIAN;
    pathname = "/academician";
    renderTour(Workspace.OdtuAcademician);
    expect(
      await screen.findByRole("dialog", {
        name: "Office Hours'a hazırlanalım",
      }),
    ).toBeInTheDocument();
    expect(getMyProgramFeatures).not.toHaveBeenCalled();
    expect(getPeerMentorProfile).not.toHaveBeenCalled();
  });

  it("stays closed away from the home page, once seen, and for workspaces without a tour", async () => {
    pathname = "/student/profile";
    const { unmount } = renderTour(Workspace.OdtuStudent);
    await flushQueries();
    expect(getMyProgramFeatures).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    unmount();

    pathname = "/student";
    writeTourOutcome("student-1", TourRole.Student, TourOutcome.Completed);
    const second = renderTour(Workspace.OdtuStudent);
    await flushQueries();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    second.unmount();

    renderTour(Workspace.GirisimMentee);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("waits for the session before deciding", () => {
    session = null;
    renderTour(Workspace.OdtuStudent);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("remembers Şimdilik Atla and does not open again", async () => {
    const user = userEvent.setup();
    renderTour(Workspace.OdtuStudent);
    await user.click(
      await screen.findByRole("button", { name: "Şimdilik Atla" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(readTourOutcome("student-1", TourRole.Student)).toBe(
      TourOutcome.Skipped,
    );
  });
});

describe("ProductTour steps", () => {
  it("highlights the menu item and moves on when the user clicks it", async () => {
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuStudent,
      <a href="#office-hours" data-tour="nav-officeHours">
        Office Hours
      </a>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Turu Başlat" }),
    );

    const card = stepCard();
    expect(within(card).getByText("Adım 1 / 5")).toBeInTheDocument();
    expect(
      within(card).getByRole("progressbar", { name: "Tur ilerlemesi" }),
    ).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByText("Adım 1 / 5: Office Hours'a git")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    expect(screen.getByTestId("tour-pane-top")).toBeInTheDocument();
    // One filled highlight on the element, no outline or pulsing halo around it.
    const highlight = screen.getByTestId("tour-highlight");
    expect(highlight.className).toMatch(/bg-brand-odtu-primary/);
    expect(highlight.className).not.toMatch(/border|animate-pulse/);
    expect(
      within(card).queryByRole("button", { name: "İleri" }),
    ).not.toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", { name: "Office Hours'a tıkla" }),
    );
    expect(screen.getByRole("link", { name: "Office Hours" })).toHaveFocus();

    await user.click(screen.getByRole("link", { name: "Office Hours" }));
    expect(
      within(stepCard()).getByRole("heading", { name: "Bir akademisyen seç" }),
    ).toBeInTheDocument();
    expect(within(stepCard()).getByText("Adım 2 / 5")).toBeInTheDocument();
  });

  it("moves on from the weekly hours only with İleri, so the card's own buttons stay usable", async () => {
    session = ACADEMICIAN;
    pathname = "/academician/availability";
    seedTourStep("academic-1", TourRole.Academician, 1);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuAcademician,
      <section data-tour="availability-weekly">
        Haftalık saatler
        <button type="button">+ Ekle</button>
      </section>,
    );
    const card = await screen.findByRole("dialog", {
      name: "Haftalık saatlerini ekle",
    });
    expect(
      within(card).queryByRole("button", {
        name: "Haftalık saatlerine tıkla",
      }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "+ Ekle" }));
    expect(
      screen.getByRole("dialog", { name: "Haftalık saatlerini ekle" }),
    ).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "İleri" }));
    expect(
      screen.getByRole("dialog", { name: "Gelen talebi aç" }),
    ).toBeInTheDocument();
  });

  it("offers İleri when nothing in the element can be pressed", async () => {
    session = ACADEMICIAN;
    pathname = "/academician";
    seedTourStep("academic-1", TourRole.Academician, 0);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuAcademician,
      <div data-tour="availability-add">Müsaitlik</div>,
    );
    const card = await screen.findByRole("dialog", {
      name: "Müsaitliğini ekle",
    });
    expect(
      within(card).queryByRole("button", { name: "Müsaitlik Ekle'ye tıkla" }),
    ).not.toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "İleri" }));
    expect(
      screen.getByRole("dialog", { name: "Haftalık saatlerini ekle" }),
    ).toBeInTheDocument();
  });

  it("points the hint at the button inside a wrapper that carries the anchor", async () => {
    session = ACADEMICIAN;
    pathname = "/academician";
    seedTourStep("academic-1", TourRole.Academician, 0);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuAcademician,
      <div data-tour="availability-add">
        <button type="button" disabled>
          Kapalı
        </button>
        <button type="button">Müsaitlik Ekle</button>
      </div>,
    );
    const card = await screen.findByRole("dialog", {
      name: "Müsaitliğini ekle",
    });
    expect(
      within(card).queryByRole("button", { name: "İleri" }),
    ).not.toBeInTheDocument();
    await user.click(
      within(card).getByRole("button", { name: "Müsaitlik Ekle'ye tıkla" }),
    );
    expect(
      screen.getByRole("button", { name: "Müsaitlik Ekle" }),
    ).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Müsaitlik Ekle" }));
    expect(
      screen.getByRole("dialog", { name: "Haftalık saatlerini ekle" }),
    ).toBeInTheDocument();
  });

  it("waits for the success banner after the send button, so a failed send keeps the form", async () => {
    pathname = "/student/office-hours/academic-9";
    seedTourStep("student-1", TourRole.Student, 3);
    const user = userEvent.setup();
    const { rerender } = renderTour(
      Workspace.OdtuStudent,
      <button type="button" data-tour="appointment-request-submit">
        Talep Gönder
      </button>,
    );
    await screen.findByRole("dialog", { name: "Konunu yaz ve gönder" });
    await user.click(screen.getByRole("button", { name: "Talep Gönder" }));
    expect(
      screen.getByRole("dialog", { name: "Konunu yaz ve gönder" }),
    ).toBeInTheDocument();

    pathname = "/student/appointments";
    rerender(
      <InLocale locale="tr">
        <div data-tour="appointment-request-sent">
          Randevu talebin gönderildi
        </div>
        <ProductTour workspace={Workspace.OdtuStudent} />
      </InLocale>,
    );
    expect(
      await screen.findByRole("dialog", { name: "Talebin gönderildi" }),
    ).toBeInTheDocument();
  });

  it("carries on without the element after a wait, and opens the step's page", () => {
    vi.useFakeTimers();
    session = ACADEMICIAN;
    pathname = "/academician/profile";
    seedTourStep("academic-1", TourRole.Academician, 0);
    renderTour(Workspace.OdtuAcademician);
    expect(
      screen.queryByText(
        "Bu adımın alanı şu an ekranda yok; İleri ile devam edebilirsin.",
      ),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(TARGET_WAIT_MS);
    });
    expect(
      screen.getByText(
        "Bu adımın alanı şu an ekranda yok; İleri ile devam edebilirsin.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId("tour-backdrop")).toBeInTheDocument();
    expect(push).toHaveBeenCalledWith("/academician");

    fireEvent.click(screen.getByRole("button", { name: "İleri" }));
    expect(
      screen.getByRole("dialog", { name: "Haftalık saatlerini ekle" }),
    ).toBeInTheDocument();
  });

  it("opens Office Hours itself when step 1 ended with İleri (the menu is a closed drawer on a phone)", async () => {
    vi.useFakeTimers();
    seedTourStep("student-1", TourRole.Student, 1);
    renderTour(Workspace.OdtuStudent);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(
      screen.getByRole("dialog", { name: "Bir akademisyen seç" }),
    ).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TARGET_WAIT_MS);
    });
    expect(push).toHaveBeenCalledWith("/student/office-hours");
  });

  it("skips the tour with Turu atla and remembers it", async () => {
    seedTourStep("student-1", TourRole.Student, 2);
    const user = userEvent.setup();
    renderTour(Workspace.OdtuStudent);
    const card = await screen.findByRole("dialog", { name: "Gün ve saat seç" });
    await user.click(within(card).getByRole("button", { name: "Turu atla" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(readTourOutcome("student-1", TourRole.Student)).toBe(
      TourOutcome.Skipped,
    );
  });

  it("closes with the X and with Escape like Turu atla", async () => {
    seedTourStep("student-1", TourRole.Student, 1);
    const user = userEvent.setup();
    const { unmount } = renderTour(Workspace.OdtuStudent);
    const card = await screen.findByRole("dialog", {
      name: "Bir akademisyen seç",
    });
    await user.click(within(card).getByRole("button", { name: "Turu kapat" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    unmount();

    resetProductTour();
    seedTourStep("student-1", TourRole.Student, 1);
    renderTour(Workspace.OdtuStudent);
    const again = await screen.findByRole("dialog", {
      name: "Bir akademisyen seç",
    });
    fireEvent.keyDown(again, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("ProductTour end", () => {
  it("finishes with Turu Bitir, then leads home and remembers it", async () => {
    pathname = "/student/appointments";
    seedTourStep("student-1", TourRole.Student, 4);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuStudent,
      <div data-tour="appointment-request-sent">
        Randevu talebin gönderildi
      </div>,
    );
    const card = await screen.findByRole("dialog", {
      name: "Talebin gönderildi",
    });
    expect(
      within(card).queryByRole("button", { name: "İleri" }),
    ).not.toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Turu Bitir" }));

    const end = screen.getByRole("dialog", { name: "Hazırsın!" });
    expect(
      within(end).getByText("Turu Profilim'den tekrar izleyebilirsin."),
    ).toBeInTheDocument();
    // Saved already: closing the tab here must not bring the tour back.
    expect(readTourOutcome("student-1", TourRole.Student)).toBe(
      TourOutcome.Completed,
    );
    await user.click(
      within(end).getByRole("button", { name: "Ana Sayfa'ya Dön" }),
    );
    expect(push).toHaveBeenCalledWith("/student");
    expect(readTourOutcome("student-1", TourRole.Student)).toBe(
      TourOutcome.Completed,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("ends the academician tour on the Kabul Et click and goes to Randevularım", async () => {
    session = ACADEMICIAN;
    pathname = "/academician/appointments";
    seedTourStep("academic-1", TourRole.Academician, 3);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuAcademician,
      <button type="button" data-tour="request-drawer-accept">
        Kabul Et
      </button>,
    );
    await screen.findByRole("dialog", { name: "Talebi yanıtla" });
    await user.click(screen.getByRole("button", { name: "Kabul Et" }));
    const end = screen.getByRole("dialog", { name: "Hazırsın!" });
    await user.click(
      within(end).getByRole("button", { name: "Randevularım'a Dön" }),
    );
    expect(push).toHaveBeenCalledWith("/academician/appointments");
  });

  it("counts closing the end dialog with Escape as finished, without leaving the page", async () => {
    pathname = "/student/appointments";
    seedTourStep("student-1", TourRole.Student, 4);
    const user = userEvent.setup();
    renderTour(Workspace.OdtuStudent);
    const card = await screen.findByRole("dialog", {
      name: "Talebin gönderildi",
    });
    await user.click(within(card).getByRole("button", { name: "Turu Bitir" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(readTourOutcome("student-1", TourRole.Student)).toBe(
      TourOutcome.Completed,
    );
  });
});

describe("ProductTour after the reviewers' cases", () => {
  it("keeps the step saved before a reload on the home page instead of reopening the welcome", async () => {
    session = ACADEMICIAN;
    pathname = "/academician";
    seedTourStep("academic-1", TourRole.Academician, 2);
    renderTour(Workspace.OdtuAcademician);
    expect(
      await screen.findByRole("dialog", { name: "Gelen talebi aç" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Office Hours'a hazırlanalım" }),
    ).not.toBeInTheDocument();
  });

  it("does not bring the welcome back after Şimdilik Atla when the browser refuses to save", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    session = ACADEMICIAN;
    pathname = "/academician";
    const user = userEvent.setup();
    renderTour(Workspace.OdtuAcademician);
    await user.click(
      await screen.findByRole("button", { name: "Şimdilik Atla" }),
    );
    await flushQueries();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("treats a hidden copy of the element (the desktop menu on a phone) as missing", () => {
    vi.useFakeTimers();
    session = ACADEMICIAN;
    pathname = "/academician";
    seedTourStep("academic-1", TourRole.Academician, 0);
    renderTour(
      Workspace.OdtuAcademician,
      <nav hidden>
        <button type="button" data-tour="availability-add">
          Müsaitlik Ekle
        </button>
      </nav>,
    );
    expect(screen.queryByTestId("tour-pane-top")).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(TARGET_WAIT_MS);
    });
    expect(screen.getByTestId("tour-backdrop")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "İleri" })).toBeInTheDocument();
  });

  it("skips with Escape wherever focus is, but leaves Escape to an open page dialog", async () => {
    session = ACADEMICIAN;
    pathname = "/academician/appointments";
    seedTourStep("academic-1", TourRole.Academician, 3);
    const { rerender } = renderTour(
      Workspace.OdtuAcademician,
      <div role="dialog" aria-modal="true" aria-label="Randevu talebi">
        <button type="button" data-tour="request-drawer-accept">
          Kabul Et
        </button>
      </div>,
    );
    await screen.findByRole("dialog", { name: "Talebi yanıtla" });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.getByRole("dialog", { name: "Talebi yanıtla" }),
    ).toBeInTheDocument();

    rerender(
      <InLocale locale="tr">
        <ProductTour workspace={Workspace.OdtuAcademician} />
      </InLocale>,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(readTourOutcome("academic-1", TourRole.Academician)).toBe(
      TourOutcome.Skipped,
    );
  });

  it("moves one step on a double click", async () => {
    session = ACADEMICIAN;
    pathname = "/academician";
    seedTourStep("academic-1", TourRole.Academician, 0);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuAcademician,
      <button type="button" data-tour="availability-add">
        Müsaitlik Ekle
      </button>,
    );
    await screen.findByRole("dialog", { name: "Müsaitliğini ekle" });
    await user.dblClick(screen.getByRole("button", { name: "Müsaitlik Ekle" }));
    expect(
      screen.getByRole("dialog", { name: "Haftalık saatlerini ekle" }),
    ).toBeInTheDocument();
  });
});

/** An İŞKUR intern of the running semester, as the backend's reveal and features describe them. */
function iskurIntern(placed: boolean, peerMentoring = true) {
  session = odtuSession();
  vi.mocked(getIskurTeamReveal).mockResolvedValue(
    placed ? reveal() : reveal({ placement: null, onboardingSubmitted: false }),
  );
  vi.mocked(getMyProgramFeatures).mockResolvedValue(
    peerMentoring
      ? [ProgramFeature.Iskur, ProgramFeature.PeerMentoring]
      : [ProgramFeature.Iskur],
  );
}

describe("ProductTour for what each student has today", () => {
  it("walks an intern not in a team yet from the placement card to Profilim", async () => {
    iskurIntern(false);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuStudent,
      <>
        <div data-tour="iskur-placement">Yerleştirme formunu doldur</div>
        <a href="#peer" data-tour="nav-peerMentoring">
          Akran Mentörlüğü
        </a>
        <a href="#profile" data-tour="nav-myProfile">
          Profilim
        </a>
      </>,
    );
    expect(
      await screen.findByRole("dialog", { name: "hocam’a hoş geldin" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Yerleştirme formunu gönder")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Turu Başlat" }));

    expect(
      within(stepCard()).getByRole("heading", { name: "Yerleştirme durumun" }),
    ).toBeInTheDocument();
    expect(within(stepCard()).getByText("Adım 1 / 3")).toBeInTheDocument();
    await user.click(within(stepCard()).getByRole("button", { name: "İleri" }));
    expect(
      within(stepCard()).getByText(/Mentorluk almak istersen/),
    ).toBeInTheDocument();
    await user.click(within(stepCard()).getByRole("button", { name: "İleri" }));
    expect(
      within(stepCard()).getByRole("heading", { name: "Profilim" }),
    ).toBeInTheDocument();
    await user.click(
      within(stepCard()).getByRole("button", { name: "Turu Bitir" }),
    );
    expect(
      screen.getByText(
        "Ekibin belli olunca Ana Sayfa’da seni kısa bir tur daha karşılayacak.",
      ),
    ).toBeInTheDocument();
    expect(readTourOutcome("student-1", TourRole.IskurNewcomer)).toBe(
      TourOutcome.Completed,
    );
  });

  it("leaves out the Akran Mentörlüğü step when the semester does not run peer mentoring", async () => {
    iskurIntern(false, false);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuStudent,
      <div data-tour="iskur-placement">Yerleştirme bekleniyor</div>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Turu Başlat" }),
    );
    expect(within(stepCard()).getByText("Adım 1 / 2")).toBeInTheDocument();
  });

  it("walks a placed intern through the home blocks, the work log and Mesajlar", async () => {
    iskurIntern(true);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuStudent,
      <>
        <section data-tour="iskur-team">Ekibim</section>
        <section data-tour="iskur-todo">Yapılacaklar</section>
        <section data-tour="iskur-this-week">Bu Haftam</section>
        <span data-tour="iskur-work-log">
          <a href="#log">Çalışma kaydını aç</a>
        </span>
        <button type="button" data-tour="iskur-messages">
          Mesajlar
        </button>
      </>,
    );
    expect(
      await screen.findByRole("dialog", {
        name: "Ekibinle çalışmaya başlayalım",
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Turu Başlat" }));

    for (const title of ["Ekibim", "Yapılacaklar", "Bu Haftam"]) {
      expect(
        within(stepCard()).getByRole("heading", { name: title }),
      ).toBeInTheDocument();
      await user.click(
        within(stepCard()).getByRole("button", { name: "İleri" }),
      );
    }
    expect(
      within(stepCard()).getByRole("heading", { name: "Çalışma kaydı" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Çalışma kaydını aç" }));
    expect(
      within(stepCard()).getByRole("heading", { name: "Mesajlar" }),
    ).toBeInTheDocument();
    expect(within(stepCard()).getByText("Adım 5 / 5")).toBeInTheDocument();
  });

  it("does not walk an intern back through the placement once they saw the team tour", async () => {
    iskurIntern(false);
    writeTourOutcome("student-1", TourRole.IskurIntern, TourOutcome.Skipped);
    renderTour(Workspace.OdtuStudent);
    await flushQueries();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the team tour once an intern is placed, though they saw the placement one", async () => {
    iskurIntern(true);
    writeTourOutcome(
      "student-1",
      TourRole.IskurNewcomer,
      TourOutcome.Completed,
    );
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("dialog", {
        name: "Ekibinle çalışmaya başlayalım",
      }),
    ).toBeInTheDocument();
  });

  it("opens no new tour by itself for a student who finished the old one", async () => {
    iskurIntern(true);
    writeTourOutcome("student-1", TourRole.Student, TourOutcome.Completed);
    renderTour(Workspace.OdtuStudent);
    await waitFor(() => {
      expect(readTourOutcome("student-1", TourRole.IskurIntern)).toBe(
        TourOutcome.Completed,
      );
    });
    await flushQueries();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the new tour once to a student who skipped the old İŞKUR tour", async () => {
    iskurIntern(true);
    writeTourOutcome("student-1", TourRole.PeerMentor, TourOutcome.Skipped);
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("dialog", {
        name: "Ekibinle çalışmaya başlayalım",
      }),
    ).toBeInTheDocument();
  });

  it("gives a student outside İŞKUR the find-a-mentor tour while Office Hours is closed", async () => {
    session = odtuSession();
    vi.mocked(getMyProgramFeatures).mockResolvedValue([
      ProgramFeature.PeerMentoring,
    ]);
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("dialog", { name: "Akran mentorunu bulalım" }),
    ).toBeInTheDocument();
  });

  it("replaces a welcome left from before the student was placed with the team tour's", async () => {
    iskurIntern(true);
    writeTourRun("student-1", {
      role: TourRole.IskurNewcomer,
      phase: TourPhase.Welcome,
      stepIndex: 0,
    });
    renderTour(Workspace.OdtuStudent);
    expect(
      await screen.findByRole("dialog", {
        name: "Ekibinle çalışmaya başlayalım",
      }),
    ).toBeInTheDocument();
    expect(readTourOutcome("student-1", TourRole.IskurNewcomer)).toBeNull();
  });

  it("opens no tour while a peer mentor's requests cannot be read", async () => {
    mentorWithRequest();
    vi.mocked(getReceivedPeerRequests).mockRejectedValue(
      new ClientApiError("Sunucu hatası", 500),
    );
    renderTour(Workspace.OdtuStudent);
    await settledAfter(() =>
      expect(getReceivedPeerRequests).toHaveBeenCalled(),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("leaves Escape to the open Mesajlar panel on the last step instead of skipping the tour", async () => {
    iskurIntern(true);
    seedTourStep("student-1", TourRole.IskurIntern, 4);
    renderTour(
      Workspace.OdtuStudent,
      <>
        <button type="button" data-tour="iskur-messages">
          Mesajlar
        </button>
        <div role="region" aria-label="Mesajlar" data-escape-layer />
      </>,
    );
    expect(
      await screen.findByRole("heading", { name: "Mesajlar" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(stepCard()).toBeInTheDocument();
    expect(readTourOutcome("student-1", TourRole.IskurIntern)).toBeNull();
  });

  it("opens no tour while it cannot tell whether the student is an intern", async () => {
    vi.mocked(getIskurTeamReveal).mockRejectedValue(
      new ClientApiError("Sunucu hatası", 500),
    );
    renderTour(Workspace.OdtuStudent);
    await flushQueries();
    expect(getIskurTeamReveal).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("ProductTourReplayButton", () => {
  it("opens the tour again from Profilim after it was finished", async () => {
    pathname = "/student/profile";
    writeTourOutcome("student-1", TourRole.Student, TourOutcome.Completed);
    const user = userEvent.setup();
    renderTour(
      Workspace.OdtuStudent,
      <ProductTourReplayButton workspace={Workspace.OdtuStudent} />,
    );
    await user.click(
      await screen.findByRole("button", { name: "Turu tekrar izle" }),
    );
    expect(
      screen.getByRole("dialog", { name: "İlk randevunu birlikte alalım" }),
    ).toBeInTheDocument();
  });

  it("is not shown in a workspace without a tour", () => {
    renderWithQueryClient(
      <InLocale locale="tr">
        <ProductTourReplayButton workspace={Workspace.GirisimMentee} />
      </InLocale>,
    );
    expect(
      screen.queryByRole("button", { name: "Turu tekrar izle" }),
    ).not.toBeInTheDocument();
  });
});
