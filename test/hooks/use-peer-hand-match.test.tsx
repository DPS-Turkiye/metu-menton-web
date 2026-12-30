import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { COORDINATOR_PEER_MATCHES_QUERY_KEY } from "@/hooks/use-coordinator-peer-matches";
import {
  usePeerHandMatchForm,
  usePeerMatchEnd,
} from "@/hooks/use-peer-hand-match";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import {
  createPeerHandMatch,
  endPeerMatch,
  getPeerHandMatchCandidates,
  getPeerHandMatchSlots,
} from "@/lib/client/coordinator-peer-matches";
import { useToastStore } from "@/stores/toast-store";
import { HandMatchWarning } from "@/types/coordinator-peer-matches";
import {
  coordinatorPeerMatch,
  handMatchCandidates,
  handMatchMentor,
  handMatchSlot,
} from "@test/fixtures/coordinator-peer-matches";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/coordinator-peer-matches", () => ({
  getCoordinatorPeerMatches: vi.fn(),
  getPeerHandMatchCandidates: vi.fn(),
  getPeerHandMatchSlots: vi.fn(),
  createPeerHandMatch: vi.fn(),
  endPeerMatch: vi.fn(),
}));

const lastToast = () => useToastStore.getState().toasts.at(-1)?.message;

function renderForm(initialProgramId: string | null = "program-peer") {
  const onDone = vi.fn();
  const { queryClient, wrapper } = queryWrapper();
  const view = renderHook(
    () => usePeerHandMatchForm({ initialProgramId, onDone }),
    { wrapper },
  );
  return { ...view, onDone, queryClient };
}

async function pickPair(
  result: ReturnType<typeof renderForm>["result"],
  category = PeerTopicCategory.CareerInternship,
) {
  await waitFor(() => expect(result.current.students).toHaveLength(1));
  act(() => {
    result.current.chooseStudent("student-1");
    result.current.chooseCategory(category);
    result.current.chooseMentor("mentor-1");
  });
  await waitFor(() => expect(result.current.slots.list).toHaveLength(1));
}

describe("usePeerHandMatchForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates(),
    );
    vi.mocked(getPeerHandMatchSlots).mockResolvedValue([handMatchSlot()]);
    vi.mocked(createPeerHandMatch).mockResolvedValue({
      requestId: "request-9",
      proposalId: "proposal-9",
      proposedAt: "2026-12-20T09:00:00Z",
    });
  });

  it("asks for the pair's free times only once both are picked, and matches with the chosen time", async () => {
    const { result, onDone, queryClient } = renderForm();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await waitFor(() => expect(result.current.students).toHaveLength(1));
    expect(getPeerHandMatchCandidates).toHaveBeenCalledWith("program-peer");
    expect(result.current.slots.pairPicked).toBe(false);
    expect(getPeerHandMatchSlots).not.toHaveBeenCalled();

    await pickPair(result);
    expect(getPeerHandMatchSlots).toHaveBeenCalledWith(
      "program-peer",
      "mentor-1",
      "student-1",
    );
    expect(result.current.canSubmit).toBe(false);

    act(() => {
      result.current.chooseSlot("slot-1");
      result.current.setNote("  İlk görüşmede staj başvurularına bakın.  ");
    });
    expect(result.current.canSubmit).toBe(true);
    await act(() => result.current.submit());

    expect(createPeerHandMatch).toHaveBeenCalledWith({
      programId: "program-peer",
      studentId: "student-1",
      mentorId: "mentor-1",
      category: PeerTopicCategory.CareerInternship,
      slotId: "slot-1",
      note: "İlk görüşmede staj başvurularına bakın.",
      override: false,
    });
    expect(onDone).toHaveBeenCalled();
    expect(lastToast()).toBe(
      "Eşleşme yapıldı; iki öğrenciye de saat önerisi gitti.",
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: COORDINATOR_PEER_MATCHES_QUERY_KEY,
    });
  });

  it("needs the coordinator's confirmation for a mentor the screen warns about, asked again on any change", async () => {
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({
        mentors: [handMatchMentor({ acceptingRequests: false })],
      }),
    );
    const { result } = renderForm();
    await pickPair(result, PeerTopicCategory.AcademicDevelopment);
    act(() => result.current.chooseSlot("slot-1"));

    expect(result.current.warnings).toEqual([
      HandMatchWarning.Paused,
      HandMatchWarning.CategoryNotListed,
    ]);
    expect(result.current.canSubmit).toBe(false);
    act(() => result.current.setOverride(true));
    expect(result.current.canSubmit).toBe(true);

    act(() =>
      result.current.chooseCategory(PeerTopicCategory.CareerInternship),
    );
    expect(result.current.pick.override).toBe(false);
    expect(result.current.pick.slotId).toBe("slot-1");
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.setOverride(true));
    await act(() => result.current.submit());
    expect(createPeerHandMatch).toHaveBeenCalledWith(
      expect.objectContaining({ override: true }),
    );
  });

  it("never matches a full mentor, confirmed or not", async () => {
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({
        mentors: [handMatchMentor({ menteeCapacity: 1, activeMentees: 1 })],
      }),
    );
    const { result } = renderForm();
    await pickPair(result);
    act(() => result.current.chooseSlot("slot-1"));
    act(() => result.current.setOverride(true));

    expect(result.current.mentorFull).toBe(true);
    expect(result.current.canSubmit).toBe(false);
    await act(() => result.current.submit());
    expect(createPeerHandMatch).not.toHaveBeenCalled();
  });

  it("keeps the confirmation when only the time changes", async () => {
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({
        mentors: [handMatchMentor({ acceptingRequests: false })],
      }),
    );
    const { result } = renderForm();
    await pickPair(result);

    act(() => result.current.setOverride(true));
    act(() => result.current.chooseSlot("slot-1"));

    expect(result.current.pick.override).toBe(true);
    expect(result.current.canSubmit).toBe(true);
  });

  it("sends the match once however fast the button is pressed again", async () => {
    let answer: (
      value: Awaited<ReturnType<typeof createPeerHandMatch>>,
    ) => void = () => undefined;
    vi.mocked(createPeerHandMatch).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { result, onDone } = renderForm();
    await pickPair(result);
    act(() => result.current.chooseSlot("slot-1"));

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.submit();
      void result.current.submit();
    });
    await act(async () => {
      answer({
        requestId: "request-9",
        proposalId: "proposal-9",
        proposedAt: "2026-12-20T09:00:00Z",
      });
      await first;
    });

    expect(createPeerHandMatch).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("forgets a mentor who left the refreshed list", async () => {
    const { result, queryClient } = renderForm();
    await pickPair(result);
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({ mentors: [] }),
    );

    await act(() => queryClient.invalidateQueries());

    await waitFor(() => expect(result.current.pick.mentorId).toBeNull());
    expect(result.current.slots.pairPicked).toBe(false);
    expect(result.current.mentor).toBeNull();
  });

  it("drops the chosen time for another pair and everything for another program", async () => {
    const { result } = renderForm();
    await pickPair(result);
    act(() => result.current.chooseSlot("slot-1"));

    act(() => result.current.chooseStudent(null));
    expect(result.current.pick.slotId).toBeNull();
    expect(result.current.slots.pairPicked).toBe(false);

    act(() => result.current.setProgramId("program-other"));
    expect(result.current.pick).toEqual({
      studentId: null,
      mentorId: null,
      category: null,
      slotId: null,
      override: false,
    });
    await waitFor(() =>
      expect(getPeerHandMatchCandidates).toHaveBeenCalledWith("program-other"),
    );
  });

  it("refuses a note that is too long and shows the server's refusal", async () => {
    vi.mocked(createPeerHandMatch).mockRejectedValue(
      new Error("Bu saat artık boş değil."),
    );
    const { result, onDone } = renderForm();
    await pickPair(result);
    act(() => {
      result.current.chooseSlot("slot-1");
      result.current.setNote("x".repeat(501));
    });
    expect(result.current.noteTooLong).toBe(true);
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.setNote("Not"));
    await act(() => result.current.submit());

    expect(result.current.error).toBe("Bu saat artık boş değil.");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("shows a mentor whose last place went meanwhile as full once the match is refused", async () => {
    vi.mocked(createPeerHandMatch).mockRejectedValue(new Error("Dolu."));
    const { result } = renderForm();
    await pickPair(result);
    act(() => result.current.chooseSlot("slot-1"));
    vi.mocked(getPeerHandMatchCandidates).mockResolvedValue(
      handMatchCandidates({
        mentors: [handMatchMentor({ menteeCapacity: 1, activeMentees: 1 })],
      }),
    );

    await act(() => result.current.submit());

    await waitFor(() => expect(result.current.mentorFull).toBe(true));
    expect(result.current.error).toBe("Dolu.");
    expect(result.current.canSubmit).toBe(false);
  });

  it("asks for nothing without a program", () => {
    const { result } = renderForm(null);

    expect(result.current.programId).toBeNull();
    expect(getPeerHandMatchCandidates).not.toHaveBeenCalled();
    expect(result.current.canSubmit).toBe(false);
  });
});

describe("usePeerMatchEnd", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(endPeerMatch).mockResolvedValue();
  });

  it("ends an ongoing match with the reason after a confirmation", async () => {
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => usePeerMatchEnd(coordinatorPeerMatch()),
      { wrapper },
    );
    expect(result.current.canEnd).toBe(true);

    act(() => {
      result.current.ask();
      result.current.setReason("Yanlış eşleşme");
    });
    expect(result.current.confirming).toBe(true);
    await act(() => result.current.confirm());

    expect(endPeerMatch).toHaveBeenCalledWith("request-1", "Yanlış eşleşme");
    expect(result.current.confirming).toBe(false);
    expect(lastToast()).toBe("Eşleşme sonlandırıldı.");
  });

  it("keeps the confirmation open with the refusal, and never ends an ended match or a too long reason", async () => {
    vi.mocked(endPeerMatch).mockRejectedValue(new Error("Yetkin yok."));
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => usePeerMatchEnd(coordinatorPeerMatch()),
      { wrapper },
    );
    act(() => {
      result.current.ask();
      result.current.setReason("x".repeat(501));
    });
    expect(result.current.reasonTooLong).toBe(true);
    await act(() => result.current.confirm());
    expect(endPeerMatch).not.toHaveBeenCalled();

    act(() => result.current.setReason(""));
    await act(() => result.current.confirm());
    expect(result.current.error).toBe("Yetkin yok.");
    expect(result.current.confirming).toBe(true);
    act(() => result.current.cancel());
    expect(result.current.confirming).toBe(false);
    expect(result.current.error).toBeNull();

    const ended = renderHook(
      () => usePeerMatchEnd(coordinatorPeerMatch({ ended: true })),
      { wrapper },
    );
    expect(ended.result.current.canEnd).toBe(false);
  });
});
