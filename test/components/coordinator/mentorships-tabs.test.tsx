import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoordinatorMentorshipsTabs } from "@/components/coordinator/mentorships-tabs";
import { getCoordinatorMentorships } from "@/lib/client/coordinator-mentorships";
import { getCoordinatorPeerMatches } from "@/lib/client/coordinator-peer-matches";
import { getCoordinatorPrograms } from "@/lib/client/coordinator-programs";
import { coordinatorMentorship } from "@test/fixtures/coordinator-mentorships";
import { coordinatorPeerMatch } from "@test/fixtures/coordinator-peer-matches";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-peer-matches", () => ({
  getCoordinatorPeerMatches: vi.fn(),
}));

vi.mock("@/lib/client/coordinator-mentorships", () => ({
  getCoordinatorMentorships: vi.fn(),
  getCoordinatorMentorship: vi.fn(),
  remindCoordinatorMentorship: vi.fn(),
}));

vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorPrograms: vi.fn(),
}));

describe("CoordinatorMentorshipsTabs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCoordinatorPrograms).mockResolvedValue([]);
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue([
      coordinatorPeerMatch(),
    ]);
    vi.mocked(getCoordinatorMentorships).mockResolvedValue([
      coordinatorMentorship(),
    ]);
  });

  it("opens on the peer matches and switches to the mentorships", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsTabs initialSelectedId={null} tabParam={null} />,
    );

    expect(
      screen.getByRole("tab", { name: "Akran eşleşmeleri" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(
      await screen.findByText("Mert Demir ↔ Ayşe Yıldız"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tabpanel", { name: "Akran eşleşmeleri" }),
    ).toBeInTheDocument();
    expect(getCoordinatorMentorships).not.toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: "Mentorluklar" }));

    expect(await screen.findByText("Ayşe Demir ↔ Lumen")).toBeInTheDocument();
    expect(
      screen.queryByText("Mert Demir ↔ Ayşe Yıldız"),
    ).not.toBeInTheDocument();
  });

  it("starts the peer matches with the address's filter and program", async () => {
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue([
      coordinatorPeerMatch(),
      coordinatorPeerMatch({
        requestId: "request-2",
        mentee: { id: "mentee-2", name: "Can Kaya" },
        ended: true,
      }),
    ]);
    renderWithQueryClient(
      <CoordinatorMentorshipsTabs
        initialSelectedId={null}
        tabParam={null}
        filterParam="ongoing"
        programParam="program-peer"
      />,
    );

    expect(
      await screen.findByText("Mert Demir ↔ Ayşe Yıldız"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Mert Demir ↔ Can Kaya")).not.toBeInTheDocument();
    expect(getCoordinatorPeerMatches).toHaveBeenCalledWith("program-peer");
  });

  it("opens on the mentorships when the address asks for their tab", async () => {
    renderWithQueryClient(
      <CoordinatorMentorshipsTabs
        initialSelectedId={null}
        tabParam="mentorships"
      />,
    );

    expect(
      screen.getByRole("tabpanel", { name: "Mentorluklar" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Ayşe Demir ↔ Lumen")).toBeInTheDocument();
  });

  it("opens on the mentorships when a link names one", async () => {
    renderWithQueryClient(
      <CoordinatorMentorshipsTabs
        initialSelectedId="mentorship-x"
        tabParam={null}
      />,
    );

    expect(screen.getByRole("tab", { name: "Mentorluklar" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await screen.findByText("Ayşe Demir ↔ Lumen")).toBeInTheDocument();
    expect(getCoordinatorPeerMatches).not.toHaveBeenCalled();
  });
});
