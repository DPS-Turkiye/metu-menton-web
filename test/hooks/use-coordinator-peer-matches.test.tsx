import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  useCoordinatorMentorshipsTab,
  useCoordinatorPeerMatchList,
} from "@/hooks/use-coordinator-peer-matches";
import { ProgramType } from "@/interfaces/program";
import { getCoordinatorPeerMatches } from "@/lib/client/coordinator-peer-matches";
import { getCoordinatorPrograms } from "@/lib/client/coordinator-programs";
import { MENTORSHIP_PAGE_SIZE } from "@/lib/coordinator-mentorships";
import {
  CoordinatorMentorshipsTab,
  PeerMatchFilter,
} from "@/types/coordinator-peer-matches";
import { coordinatorPeerMatch } from "@test/fixtures/coordinator-peer-matches";
import { coordinatorProgram } from "@test/fixtures/coordinator-programs";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-peer-matches", () => ({
  getCoordinatorPeerMatches: vi.fn(),
}));

vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorPrograms: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

const peerProgram = coordinatorProgram({
  id: "program-peer",
  name: "İŞKUR Güz 2026",
  type: ProgramType.PeerMentoring,
});
const startupProgram = coordinatorProgram();
const ongoing = coordinatorPeerMatch();
const ended = coordinatorPeerMatch({
  requestId: "request-2",
  mentee: { id: "mentee-2", name: "Can Kaya" },
  ended: true,
});

describe("useCoordinatorPeerMatchList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCoordinatorPrograms).mockResolvedValue([
      peerProgram,
      startupProgram,
    ]);
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue([ongoing, ended]);
  });

  it("opens and closes Yeni eşleşme for a caller who runs a program's peer mentoring", async () => {
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.canHandMatch).toBe(true));
    expect(result.current.handMatchOpen).toBe(false);

    act(() => result.current.openHandMatch());
    expect(result.current.handMatchOpen).toBe(true);
    act(() => result.current.closeHandMatch());
    expect(result.current.handMatchOpen).toBe(false);
  });

  it("starts with the filter and the program it was given", async () => {
    const { result } = renderHook(
      () => useCoordinatorPeerMatchList("ongoing", "program-peer"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.visible).toEqual([ongoing]));
    expect(result.current.filter).toBe(PeerMatchFilter.Ongoing);
    expect(result.current.programId).toBe("program-peer");
    expect(getCoordinatorPeerMatches).toHaveBeenCalledWith("program-peer");
    expect(getCoordinatorPeerMatches).not.toHaveBeenCalledWith(null);
  });

  it("loads every program's matches and offers only peer programs to pick", async () => {
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.visible).toHaveLength(2));
    await waitFor(() =>
      expect(result.current.programOptions).toEqual([peerProgram]),
    );
    expect(getCoordinatorPeerMatches).toHaveBeenCalledWith(null);
    expect(result.current.counts).toEqual({
      [PeerMatchFilter.All]: 2,
      [PeerMatchFilter.Ongoing]: 1,
      [PeerMatchFilter.Ended]: 1,
    });
  });

  it("asks again for the program picked", async () => {
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.visible).toHaveLength(2));

    act(() => result.current.setProgramId("program-peer"));

    await waitFor(() =>
      expect(getCoordinatorPeerMatches).toHaveBeenCalledWith("program-peer"),
    );
    expect(result.current.programId).toBe("program-peer");
  });

  it("narrows the rows by the filter and the search", async () => {
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.visible).toHaveLength(2));

    act(() => result.current.setFilter(PeerMatchFilter.Ended));
    expect(result.current.visible).toEqual([ended]);

    act(() => {
      result.current.setFilter(PeerMatchFilter.All);
      result.current.setSearch("ayşe");
    });
    expect(result.current.visible).toEqual([ongoing]);
  });

  it("closes the open match when another program is picked", async () => {
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.visible).toHaveLength(2));
    act(() => result.current.open("request-2"));

    act(() => result.current.setProgramId("program-peer"));
    act(() => result.current.setProgramId(null));

    await waitFor(() => expect(result.current.visible).toHaveLength(2));
    expect(result.current.selected).toBeNull();
  });

  it("goes back to the first page when the filter changes", async () => {
    const many = Array.from({ length: MENTORSHIP_PAGE_SIZE + 1 }, (_, index) =>
      coordinatorPeerMatch({ requestId: `request-${String(index)}` }),
    );
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue(many);
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.hasMore).toBe(true));
    act(() => result.current.showMore());
    expect(result.current.visible).toHaveLength(MENTORSHIP_PAGE_SIZE + 1);

    act(() => result.current.setFilter(PeerMatchFilter.Ongoing));

    expect(result.current.visible).toHaveLength(MENTORSHIP_PAGE_SIZE);
  });

  it("opens and closes a match", async () => {
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.visible).toHaveLength(2));

    act(() => result.current.open("request-2"));
    expect(result.current.selected).toEqual(ended);

    act(() => result.current.close());
    expect(result.current.selected).toBeNull();
  });

  it("shows a page at a time and more on request", async () => {
    const many = Array.from({ length: MENTORSHIP_PAGE_SIZE + 1 }, (_, index) =>
      coordinatorPeerMatch({ requestId: `request-${String(index)}` }),
    );
    vi.mocked(getCoordinatorPeerMatches).mockResolvedValue(many);
    const { result } = renderHook(() => useCoordinatorPeerMatchList(), {
      wrapper,
    });
    await waitFor(() =>
      expect(result.current.visible).toHaveLength(MENTORSHIP_PAGE_SIZE),
    );
    expect(result.current.hasMore).toBe(true);

    act(() => result.current.showMore());

    expect(result.current.visible).toHaveLength(MENTORSHIP_PAGE_SIZE + 1);
    expect(result.current.hasMore).toBe(false);
  });
});

describe("useCoordinatorMentorshipsTab", () => {
  it("starts on peer matches and switches tabs", () => {
    const { result } = renderHook(() =>
      useCoordinatorMentorshipsTab(null, null),
    );
    expect(result.current.tab).toBe(CoordinatorMentorshipsTab.PeerMatches);

    act(() => result.current.setTab(CoordinatorMentorshipsTab.Mentorships));

    expect(result.current.tab).toBe(CoordinatorMentorshipsTab.Mentorships);
  });

  it("starts on the mentorships when a link opened one", () => {
    const { result } = renderHook(() =>
      useCoordinatorMentorshipsTab("mentorship-1", null),
    );
    expect(result.current.tab).toBe(CoordinatorMentorshipsTab.Mentorships);
  });

  it("starts on the mentorships when the address asks for their tab", () => {
    const { result } = renderHook(() =>
      useCoordinatorMentorshipsTab(null, "mentorships"),
    );
    expect(result.current.tab).toBe(CoordinatorMentorshipsTab.Mentorships);
  });
});
