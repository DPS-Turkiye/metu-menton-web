import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MEETING_PROPOSALS_QUERY_KEY } from "@/hooks/use-meeting-proposals";
import { PEER_SESSION_SLOTS_QUERY_KEY } from "@/hooks/use-peer-session-booking";
import {
  peerProposalSlotsQueryKey,
  usePeerSessionProposals,
  usePeerSuggestTime,
} from "@/hooks/use-peer-session-proposals";
import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import { STUDENT_HOME_QUERY_KEY } from "@/hooks/use-student-home";
import {
  acceptMeetingProposal,
  getMyMeetingProposals,
} from "@/lib/client/meeting-proposals";
import {
  getPeerProposalSlots,
  suggestPeerSessionTime,
} from "@/lib/client/peer-mentoring";
import { useToastStore } from "@/stores/toast-store";
import { meetingProposal } from "@test/fixtures/meeting-proposals";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/meeting-proposals", () => ({
  acceptMeetingProposal: vi.fn(),
  declineMeetingProposal: vi.fn(),
  getMyMeetingProposals: vi.fn(),
}));
vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerProposalSlots: vi.fn(),
  suggestPeerSessionTime: vi.fn(),
}));

const peer = meetingProposal({
  id: "peer-proposal",
  mentorshipId: null,
  mentorshipRequestId: "request-1",
  menteeName: "Deniz Ak",
});
const SLOT = {
  id: "slot-1",
  startsAt: "2026-11-12T08:00:00.000Z",
  durationMinutes: 30,
  booked: false,
};

const lastToast = () => useToastStore.getState().toasts.at(-1)?.message;

beforeEach(() => {
  vi.clearAllMocks();
  useToastStore.setState({ toasts: [] });
  vi.mocked(getMyMeetingProposals).mockResolvedValue([meetingProposal(), peer]);
  vi.mocked(acceptMeetingProposal).mockResolvedValue(peer);
  vi.mocked(getPeerProposalSlots).mockResolvedValue([SLOT]);
  vi.mocked(suggestPeerSessionTime).mockResolvedValue(undefined);
});

describe("usePeerSessionProposals", () => {
  it("lists only peer times, and an answer refreshes the student's appointments and home", async () => {
    const { queryClient, wrapper } = queryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => usePeerSessionProposals(), {
      wrapper,
    });
    await waitFor(() =>
      expect(result.current.proposals.map(({ id }) => id)).toEqual([
        "peer-proposal",
      ]),
    );

    act(() => result.current.accept("peer-proposal"));

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: STUDENT_APPOINTMENTS_QUERY_KEY,
      }),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: STUDENT_HOME_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: MEETING_PROPOSALS_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: PEER_SESSION_SLOTS_QUERY_KEY,
    });
  });

  it("refreshes after a refused accept, so a settled card catches up", async () => {
    vi.mocked(acceptMeetingProposal).mockRejectedValueOnce(
      new Error("Bu öneri artık açık değil."),
    );
    const { queryClient, wrapper } = queryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => usePeerSessionProposals(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.proposals).toHaveLength(1));

    act(() => result.current.accept("peer-proposal"));

    await waitFor(() =>
      expect(result.current.error?.message).toBe("Bu öneri artık açık değil."),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: MEETING_PROPOSALS_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: PEER_SESSION_SLOTS_QUERY_KEY,
    });
  });

  it("opens the suggest dialog for a live proposal and drops it once that proposal is gone", async () => {
    const { queryClient, wrapper } = queryWrapper();
    const { result } = renderHook(() => usePeerSessionProposals(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.proposals).toHaveLength(1));

    act(() => result.current.startSuggest("peer-proposal"));
    expect(result.current.suggesting).toEqual(peer);
    act(() => result.current.closeSuggest());
    expect(result.current.suggesting).toBeNull();

    act(() => result.current.startSuggest("peer-proposal"));
    vi.mocked(getMyMeetingProposals).mockResolvedValue([meetingProposal()]);
    await act(() =>
      queryClient.invalidateQueries({ queryKey: MEETING_PROPOSALS_QUERY_KEY }),
    );
    await waitFor(() => expect(result.current.proposals).toHaveLength(0));
    expect(result.current.suggesting).toBeNull();
  });
});

describe("usePeerSuggestTime", () => {
  it("loads the pair's free times and sends one, once, then closes and refreshes", async () => {
    const { queryClient, wrapper } = queryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const onDone = vi.fn();
    const { result } = renderHook(
      () => usePeerSuggestTime("request-1", onDone),
      { wrapper },
    );
    await waitFor(() => expect(result.current.slots).toEqual([SLOT]));
    expect(getPeerProposalSlots).toHaveBeenCalledWith("request-1");

    act(() => {
      result.current.suggest("slot-1");
      result.current.suggest("slot-1");
    });

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(suggestPeerSessionTime).toHaveBeenCalledOnce();
    expect(suggestPeerSessionTime).toHaveBeenCalledWith("request-1", "slot-1");
    expect(lastToast()).toBe(
      "Yeni saat önerildi; diğer öğrencinin onayı bekleniyor.",
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: MEETING_PROPOSALS_QUERY_KEY,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: peerProposalSlotsQueryKey("request-1"),
    });
  });

  it("keeps the dialog open with the error when the time was taken meanwhile, and refreshes the times", async () => {
    vi.mocked(suggestPeerSessionTime).mockRejectedValueOnce(
      new Error("Bu saat artık uygun değil."),
    );
    const { queryClient, wrapper } = queryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const onDone = vi.fn();
    const { result } = renderHook(
      () => usePeerSuggestTime("request-1", onDone),
      { wrapper },
    );
    await waitFor(() => expect(result.current.slots).toHaveLength(1));

    act(() => result.current.suggest("slot-1"));

    await waitFor(() =>
      expect(result.current.suggestError?.message).toBe(
        "Bu saat artık uygun değil.",
      ),
    );
    expect(onDone).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: peerProposalSlotsQueryKey("request-1"),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: MEETING_PROPOSALS_QUERY_KEY,
    });
    act(() => result.current.suggest("slot-1"));
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  });
});
