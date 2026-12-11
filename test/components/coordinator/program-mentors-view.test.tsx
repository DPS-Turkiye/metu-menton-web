import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramMentorsView } from "@/components/coordinator/program-mentors-view";
import {
  TeamJoinStatus,
  type ProgramTeam,
} from "@/interfaces/coordinator-program";
import { MentorPoolStatus, type MentorPoolRow } from "@/interfaces/mentor-pool";
import {
  cancelMentorInvite,
  decideProgramMentor,
  getCoordinatorProgram,
  getMentorPool,
  getMentorReview,
  getProgramTeams,
  inviteProgramMentor,
  renewMentorInvite,
} from "@/lib/client/coordinator-programs";
import {
  coordinatorProgram,
  coordinatorProgramDetail,
} from "@test/fixtures/coordinator-programs";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

// The program header is edition-aware; these screens are checked in the Teknokent edition.
vi.mock("@/hooks/use-edition", async () => {
  const { Edition } = await import("@/interfaces/edition");
  return { useEdition: () => Edition.Teknokent };
});

// Rendered outside the App Router, the real usePathname returns null.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => "/coordinator/programs/program-1",
}));

vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorProgram: vi.fn(),
  getMentorPool: vi.fn(),
  getProgramTeams: vi.fn(),
  inviteProgramMentor: vi.fn(),
  withdrawProgramMentorInvite: vi.fn(),
  getMentorReview: vi.fn(),
  decideProgramMentor: vi.fn(),
  renewMentorInvite: vi.fn(),
  cancelMentorInvite: vi.fn(),
}));

const active: MentorPoolRow = {
  mentorId: "mentor-1",
  inviteId: null,
  fullName: "Nihan Öztürk",
  email: "nihan@ozturk.design",
  status: MentorPoolStatus.Active,
  expertise: ["UX/UI Design"],
  programs: ["METU Stars"],
  activeTeams: 3,
  capacity: 4,
  since: "2026-09-20T10:00:00Z",
  expiresAt: null,
  inviteCode: null,
};
const awaiting: MentorPoolRow = {
  ...active,
  mentorId: "mentor-2",
  fullName: "Zeynep Arslan",
  email: "zeynep@arslanlaw.com",
  status: MentorPoolStatus.AwaitingApproval,
  expertise: ["Hukuk"],
  programs: [],
  activeTeams: 0,
};
const invited: MentorPoolRow = {
  ...active,
  mentorId: null,
  inviteId: "invite-1",
  fullName: null,
  email: "cagri@yilmazfinans.com",
  status: MentorPoolStatus.Invited,
  expertise: [],
  programs: [],
  activeTeams: 0,
  expiresAt: "2026-10-03T10:00:00Z",
  inviteCode: "abc123",
};

function teamRow(inviteId: string): ProgramTeam {
  return {
    inviteId,
    organizationId: null,
    name: inviteId,
    status: TeamJoinStatus.Waiting,
    leadName: null,
    leadEmail: `${inviteId}@team.co`,
    code: "BIGG26-K4TX",
    invitedAt: "2026-09-20T10:00:00Z",
    joinedAt: null,
    memberCount: 0,
    codeSentAt: null,
    codeSendFailed: false,
  };
}

describe("ProgramMentorsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      coordinatorProgramDetail(),
    );
    vi.mocked(getMentorPool).mockResolvedValue([active, awaiting, invited]);
    vi.mocked(getProgramTeams).mockResolvedValue([]);
  });

  it("adds the listed teams the program does not count yet to the Takımlar count", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      coordinatorProgramDetail({
        program: coordinatorProgram({ teamCount: 1 }),
      }),
    );
    vi.mocked(getProgramTeams).mockResolvedValue([
      teamRow("t-1"),
      teamRow("t-2"),
      teamRow("t-3"),
    ]);
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    const tabs = await screen.findByRole("navigation", {
      name: "Katılımcılar",
    });
    expect(
      await within(tabs).findByRole("link", {
        name: /^Takımlar\s*1 · \+2 bekleyen$/,
      }),
    ).toBeInTheDocument();
  });

  it("adds the mentors the pool lists but the count leaves out to the Mentor Havuzu count", async () => {
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    await screen.findByText("Nihan Öztürk");
    const tabs = screen.getByRole("navigation", { name: "Katılımcılar" });
    expect(
      await within(tabs).findByRole("link", {
        name: /^Mentor Havuzu\s*28 · \+2 bekleyen$/,
      }),
    ).toBeInTheDocument();
    expect(
      within(tabs).getByRole("link", { name: /^Takımlar\s*42$/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("· +2 bekleyen")).toBeInTheDocument();
  });

  it("shows load, pending checks and invites, and filters to the invites", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    expect(await screen.findByText("Nihan Öztürk")).toBeInTheDocument();
    expect(screen.getByText("3/4 mentorluk")).toBeInTheDocument();
    expect(screen.getByText("Kayıt bekleniyor")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Davet bekliyor 1" }));
    expect(screen.queryByText("Nihan Öztürk")).not.toBeInTheDocument();
    expect(screen.getByText("cagri@yilmazfinans.com")).toBeInTheDocument();
  });

  it("links pool mentors and join requests to their profile, but not open invites", async () => {
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    await screen.findByText("Nihan Öztürk");
    expect(
      within(screen.getByRole("row", { name: /Nihan Öztürk/ })).getByRole(
        "link",
        { name: "Profili gör: Nihan Öztürk" },
      ),
    ).toHaveAttribute("href", "/coordinator/people/mentor-1");
    expect(
      within(screen.getByRole("row", { name: /Zeynep Arslan/ })).getByRole(
        "link",
        { name: "Profili gör: Zeynep Arslan" },
      ),
    ).toHaveAttribute("href", "/coordinator/people/mentor-2");
    expect(
      within(
        screen.getByRole("row", { name: /cagri@yilmazfinans\.com/ }),
      ).queryByRole("link", { name: /^Profili gör/ }),
    ).toBeNull();
  });

  it("reads in English and filters by capacity", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <InLocale locale="en">
        <ProgramMentorsView programId="program-1" />
      </InLocale>,
    );

    expect(await screen.findByText("3/4 mentorships")).toBeInTheDocument();
    expect(screen.getByText("Waiting for sign-up")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Invited 1" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Mentorship load")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Capacity:" }),
      "Has room",
    );
    expect(screen.getByText("Nihan Öztürk")).toBeInTheDocument();
    expect(
      screen.queryByText("cagri@yilmazfinans.com"),
    ).not.toBeInTheDocument();
  });

  it("invites by email and copies the signup link for someone without an account", async () => {
    vi.mocked(inviteProgramMentor).mockResolvedValue([active, invited]);
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    await user.click(
      await screen.findByRole("button", { name: /Mentor davet et/ }),
    );
    const form = screen.getByRole("form", { name: "Mentor davet et" });
    await user.type(within(form).getByLabelText("E-posta"), "cagri@yilmaz");
    await user.click(within(form).getByRole("button", { name: "Davet et" }));
    expect(within(form).getByRole("alert")).toHaveTextContent(
      "Geçerli bir e-posta adresi girin.",
    );

    await user.type(within(form).getByLabelText("E-posta"), "finans.com");
    await user.click(within(form).getByRole("button", { name: "Davet et" }));

    expect(inviteProgramMentor).toHaveBeenCalledWith(
      "program-1",
      "cagri@yilmazfinans.com",
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("/signup?role=mentor&programInvite=abc123"),
    );
    expect(
      await screen.findByText(
        /cagri@yilmazfinans.com adresine e-postayla gönderildi/,
      ),
    ).toBeInTheDocument();
  });

  it("renews and takes back a waiting invite", async () => {
    vi.mocked(renewMentorInvite).mockResolvedValue([invited]);
    vi.mocked(cancelMentorInvite).mockResolvedValue([]);
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    await user.click(
      await screen.findByRole("button", { name: "Tekrar gönder" }),
    );
    expect(renewMentorInvite).toHaveBeenCalledWith("program-1", "invite-1");
    expect(
      await screen.findByText(/yeniden e-postayla gönderildi/),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "cagri@yilmazfinans.com davetini geri al",
      }),
    );
    expect(cancelMentorInvite).toHaveBeenCalledWith("program-1", "invite-1");
  });

  it("approves a mentor only after the coordinator confirms the expertise", async () => {
    vi.mocked(getMentorReview).mockResolvedValue({
      mentorId: "mentor-2",
      fullName: "Zeynep Arslan",
      email: "zeynep@arslanlaw.com",
      professionalTitle: "Avukat",
      requestedAt: "2026-09-24T10:00:00Z",
      viaInvite: true,
      emailVerified: true,
      linkedinUrl: null,
      invitedBy: "Elif Demir",
      expertise: ["Hukuk", "Yatırım"],
      availability: "Salı öğleden sonra",
      capacity: 3,
    });
    vi.mocked(decideProgramMentor).mockResolvedValue([active]);
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    await user.click(await screen.findByRole("button", { name: "İncele" }));
    const review = await screen.findByRole("region", {
      name: "Uzmanlık doğrulama",
    });
    expect(
      within(review).getByText("Elif Demir (koordinatör) davet etti"),
    ).toBeInTheDocument();
    expect(
      within(review).getByRole("link", { name: "Ek bilgi iste" }),
    ).toHaveAttribute("href", expect.stringContaining("mailto:zeynep@"));
    const approve = within(review).getByRole("button", {
      name: "Onayla ve havuza ekle",
    });
    expect(approve).toBeDisabled();

    await user.click(within(review).getByRole("checkbox"));
    await user.click(approve);
    expect(decideProgramMentor).toHaveBeenCalledWith(
      "program-1",
      "mentor-2",
      true,
    );
  });

  it("expands and collapses extra expertise tags per row in the mentor pool table", async () => {
    const secondMentor: MentorPoolRow = {
      ...active,
      mentorId: "mentor-3",
      fullName: "Barış Çelik",
      email: "baris@example.invalid",
      expertise: ["Finans", "Satış", "Büyüme"],
    };
    const exactTwo: MentorPoolRow = {
      ...awaiting,
      expertise: ["Hukuk", "Yatırım"],
    };
    vi.mocked(getMentorPool).mockResolvedValue([
      {
        ...active,
        expertise: ["UX/UI Design", "Hukuk", "Yatırım", "Pazarlama"],
      },
      secondMentor,
      exactTwo,
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramMentorsView programId="program-1" />);

    const nihanRow = await screen.findByRole("row", { name: /Nihan Öztürk/ });
    const barisRow = screen.getByRole("row", { name: /Barış Çelik/ });
    const zeynepRow = screen.getByRole("row", { name: /Zeynep Arslan/ });

    // Mentor with exactly 2 expertise tags shows both and has no toggle button.
    expect(within(zeynepRow).getByText("Hukuk")).toBeInTheDocument();
    expect(within(zeynepRow).getByText("Yatırım")).toBeInTheDocument();
    expect(within(zeynepRow).queryByRole("button", { name: /^\+/ })).toBeNull();

    // Mentor with 4 expertise tags shows first 2 and a +2 toggle button wired via aria-controls.
    expect(within(nihanRow).getByText("UX/UI Design")).toBeInTheDocument();
    expect(within(nihanRow).getByText("Hukuk")).toBeInTheDocument();
    expect(within(nihanRow).queryByText("Yatırım")).toBeNull();
    expect(within(nihanRow).queryByText("Pazarlama")).toBeNull();

    const expand = within(nihanRow).getByRole("button", {
      name: "+2 etiket daha göster, Nihan Öztürk",
    });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    const controlsId = expand.getAttribute("aria-controls");
    const controlled = controlsId ? document.getElementById(controlsId) : null;
    if (!controlled) throw new Error("controlled expertise container missing");

    // Expanding Nihan reveals tags inside the controlled container without expanding Barış.
    await user.click(expand);
    expect(within(controlled).getByText("Yatırım")).toBeInTheDocument();
    expect(within(controlled).getByText("Pazarlama")).toBeInTheDocument();
    const collapse = within(nihanRow).getByRole("button", {
      name: "Daha az göster, Nihan Öztürk",
    });
    expect(collapse).toHaveAttribute("aria-expanded", "true");
    const barisExpand = within(barisRow).getByRole("button", {
      name: "+1 etiket daha göster, Barış Çelik",
    });
    expect(barisExpand).toHaveAttribute("aria-expanded", "false");
    expect(within(barisRow).queryByText("Büyüme")).toBeNull();

    // Collapsing restores aria-expanded=false and the +2 button.
    await user.click(collapse);
    expect(within(nihanRow).queryByText("Yatırım")).toBeNull();
    expect(within(nihanRow).queryByText("Pazarlama")).toBeNull();
    expect(
      within(nihanRow).getByRole("button", {
        name: "+2 etiket daha göster, Nihan Öztürk",
      }),
    ).toHaveAttribute("aria-expanded", "false");

    // Keyboard activation (Enter and Space) toggles tags on Barış's row.
    barisExpand.focus();
    await user.keyboard("{Enter}");
    expect(within(barisRow).getByText("Büyüme")).toBeInTheDocument();
    await user.keyboard(" ");
    expect(within(barisRow).queryByText("Büyüme")).toBeNull();
  });

  it("renders English singular and plural expertise tag toggles", async () => {
    vi.mocked(getMentorPool).mockResolvedValue([
      {
        ...active,
        expertise: ["UX/UI Design", "Hukuk", "Yatırım", "Pazarlama"],
      },
      {
        ...awaiting,
        expertise: ["Hukuk", "Yatırım", "Pazarlama"],
      },
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(
      <InLocale locale="en">
        <ProgramMentorsView programId="program-1" />
      </InLocale>,
    );

    const nihanToggle = await screen.findByRole("button", {
      name: "+2 more tags, Nihan Öztürk",
    });
    expect(
      screen.getByRole("button", { name: "+1 more tag, Zeynep Arslan" }),
    ).toHaveAttribute("aria-expanded", "false");

    await user.click(nihanToggle);
    expect(
      screen.getByRole("button", { name: "Show less, Nihan Öztürk" }),
    ).toHaveAttribute("aria-expanded", "true");
  });
});
