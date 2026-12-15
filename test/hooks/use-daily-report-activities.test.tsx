import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useDailyReport } from "@/hooks/use-daily-report";
import { PeerActivityType, type PeerActivity } from "@/interfaces/peer-reports";
import { ToastTone } from "@/interfaces/toast";
import { getReceivedPeerRequests } from "@/lib/client/peer-mentoring";
import {
  addPeerActivity,
  deletePeerActivity,
  getPeerDailyReport,
} from "@/lib/client/peer-reports";
import type { ToastInput } from "@/stores/toast-store";
import { peerDailyReportFixture } from "@test/fixtures/peer-reports";
import { createTestQueryClient } from "@test/test-utils";

const showToast = vi.fn<(toast: ToastInput) => void>();

vi.mock("@/stores/toast-store", () => ({
  useToast: () => ({ showToast, dismiss: vi.fn() }),
}));
vi.mock("@/lib/client/peer-mentoring", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/peer-mentoring")>()),
  getReceivedPeerRequests: vi.fn(),
}));
vi.mock("@/lib/client/peer-reports", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/peer-reports")>()),
  getPeerDailyReport: vi.fn(),
  addPeerActivity: vi.fn(),
  deletePeerActivity: vi.fn(),
}));

const DAY = "2026-11-12";
const ADDED_ACTIVITY: PeerActivity = {
  id: "activity-2",
  activityDate: DAY,
  type: PeerActivityType.ResourcePrep,
  title: "Mülakat soruları listesi",
  durationMinutes: 45,
  menteeId: null,
  menteeName: null,
  description: null,
  createdAt: "2026-11-12T13:00:00Z",
};
const TYPED_ACTIVITY = {
  title: "Mülakat soruları listesi",
  durationMinutes: "45",
};

async function renderLoaded() {
  const queryClient = createTestQueryClient();
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }

  const { result } = renderHook(() => useDailyReport(DAY), { wrapper });
  await waitFor(() => expect(result.current.report).toBeDefined());
  return result;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getReceivedPeerRequests).mockResolvedValue([]);
  vi.mocked(getPeerDailyReport).mockResolvedValue(peerDailyReportFixture());
});

describe("useDailyReport activities", () => {
  it("shows the error and keeps the form open with what was typed when adding fails", async () => {
    vi.mocked(addPeerActivity).mockRejectedValue(
      new Error("Sunucuya ulaşılamadı."),
    );
    const result = await renderLoaded();

    act(() => result.current.openActivity());
    act(() => result.current.updateActivity(TYPED_ACTIVITY));
    act(() => result.current.submitActivity());

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Sunucuya ulaşılamadı.",
        tone: ToastTone.Error,
      }),
    );
    expect(addPeerActivity).toHaveBeenCalledWith({
      activityDate: DAY,
      type: PeerActivityType.ResourcePrep,
      title: "Mülakat soruları listesi",
      durationMinutes: 45,
      menteeId: null,
      description: null,
    });
    expect(result.current.activityForm).toEqual({
      type: PeerActivityType.ResourcePrep,
      title: "Mülakat soruları listesi",
      activityDate: DAY,
      durationMinutes: "45",
      menteeId: "",
      description: "",
    });
  });

  it("does not send an incomplete activity, names its wrong fields and starts clean when opened again", async () => {
    const result = await renderLoaded();

    act(() => result.current.openActivity());
    await act(async () => result.current.submitActivity());

    expect(addPeerActivity).not.toHaveBeenCalled();
    expect(result.current.activityErrors).toEqual({
      title: true,
      activityDate: false,
      durationMinutes: true,
    });

    act(() => result.current.closeActivity());
    act(() => result.current.openActivity());

    expect(result.current.activityErrors).toBeNull();
    expect(result.current.activityForm).toEqual({
      type: PeerActivityType.ResourcePrep,
      title: "",
      activityDate: DAY,
      durationMinutes: "",
      menteeId: "",
      description: "",
    });
  });

  it("closes the form, says the activity was added and loads the day again after a successful add", async () => {
    vi.mocked(addPeerActivity).mockResolvedValue(ADDED_ACTIVITY);
    const result = await renderLoaded();
    expect(getPeerDailyReport).toHaveBeenCalledOnce();

    act(() => result.current.openActivity());
    act(() => result.current.updateActivity(TYPED_ACTIVITY));
    act(() => result.current.submitActivity());

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Faaliyet eklendi.",
        tone: ToastTone.Success,
      }),
    );
    expect(result.current.activityForm).toBeNull();
    await waitFor(() => expect(getPeerDailyReport).toHaveBeenCalledTimes(2));
    expect(getPeerDailyReport).toHaveBeenLastCalledWith(DAY);
  });

  it("ignores a second add while the first is on its way", async () => {
    const pendingAdd = Promise.withResolvers<PeerActivity>();
    vi.mocked(addPeerActivity).mockReturnValue(pendingAdd.promise);
    const result = await renderLoaded();

    act(() => result.current.openActivity());
    act(() => result.current.updateActivity(TYPED_ACTIVITY));
    act(() => result.current.submitActivity());
    await waitFor(() => expect(result.current.activityBusy).toBe(true));
    await act(async () => result.current.submitActivity());

    expect(addPeerActivity).toHaveBeenCalledOnce();
    act(() => pendingAdd.resolve(ADDED_ACTIVITY));
    await waitFor(() => expect(result.current.activityBusy).toBe(false));
  });

  it("shows the error and keeps the activity in the list when deleting fails", async () => {
    vi.mocked(deletePeerActivity).mockRejectedValue(
      new Error("Faaliyet silinemedi."),
    );
    const result = await renderLoaded();

    act(() => result.current.deleteActivity("activity-1"));

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Faaliyet silinemedi.",
        tone: ToastTone.Error,
      }),
    );
    expect(deletePeerActivity).toHaveBeenCalledWith("activity-1");
    expect(result.current.activityRows.map((row) => row.id)).toEqual([
      "activity-1",
    ]);
    await waitFor(() => expect(result.current.deletingActivityId).toBeNull());
  });

  it("says the activity was deleted and loads the day again after a successful delete", async () => {
    vi.mocked(deletePeerActivity).mockResolvedValue(undefined);
    const result = await renderLoaded();
    expect(getPeerDailyReport).toHaveBeenCalledOnce();

    act(() => result.current.deleteActivity("activity-1"));

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Faaliyet silindi.",
        tone: ToastTone.Success,
      }),
    );
    expect(deletePeerActivity).toHaveBeenCalledWith("activity-1");
    await waitFor(() => expect(getPeerDailyReport).toHaveBeenCalledTimes(2));
    expect(getPeerDailyReport).toHaveBeenLastCalledWith(DAY);
    await waitFor(() => expect(result.current.deletingActivityId).toBeNull());
  });

  it("ignores a second delete while the first is on its way", async () => {
    const pendingDelete = Promise.withResolvers<void>();
    vi.mocked(deletePeerActivity).mockReturnValue(pendingDelete.promise);
    const result = await renderLoaded();

    act(() => result.current.deleteActivity("activity-1"));
    await waitFor(() =>
      expect(result.current.deletingActivityId).toBe("activity-1"),
    );
    await act(async () => result.current.deleteActivity("activity-1"));

    expect(deletePeerActivity).toHaveBeenCalledOnce();
    act(() => pendingDelete.resolve());
    await waitFor(() => expect(result.current.deletingActivityId).toBeNull());
  });
});
