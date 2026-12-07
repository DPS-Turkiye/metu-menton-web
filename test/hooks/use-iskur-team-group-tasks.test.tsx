import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  iskurTeamGroupTasksQueryKey,
  useIskurTeamGroupTasks,
} from "@/hooks/use-iskur-team-group-tasks";
import { ClientApiError } from "@/lib/client/api";
import {
  getIskurTeamGroupTasks,
  markIskurGroupTaskDone,
  reopenIskurGroupTask,
} from "@/lib/client/iskur-group-tasks";
import { useToastStore } from "@/stores/toast-store";
import {
  createIskurTeamGroupTask,
  createIskurTeamGroupTasks,
  GROUP_TASK_ID,
  GROUP_WEEK,
} from "@test/fixtures/iskur-group-tasks";
import { queryWrapper } from "@test/fixtures/query-wrapper";
import { freezeDate } from "@test/test-utils";

vi.mock("@/lib/client/iskur-group-tasks", () => ({
  getIskurTeamGroupTasks: vi.fn(),
  markIskurGroupTaskDone: vi.fn(),
  reopenIskurGroupTask: vi.fn(),
}));

const lastToast = () => useToastStore.getState().toasts.at(-1)?.message;

async function renderLoaded(weekStart = GROUP_WEEK) {
  const { queryClient, wrapper } = queryWrapper();
  const view = renderHook(() => useIskurTeamGroupTasks(weekStart, true), {
    wrapper,
  });
  await waitFor(() => expect(view.result.current.isLoading).toBe(false));
  return { ...view, queryClient };
}

describe("useIskurTeamGroupTasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    freezeDate("2026-12-08T10:00:00Z");
    vi.mocked(getIskurTeamGroupTasks).mockImplementation((weekStart) =>
      Promise.resolve(createIskurTeamGroupTasks({ weekStart })),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits for Ekibim to find the team", () => {
    const { wrapper } = queryWrapper();
    renderHook(() => useIskurTeamGroupTasks(GROUP_WEEK, false), { wrapper });
    expect(getIskurTeamGroupTasks).not.toHaveBeenCalled();
  });

  it("lets a leader act on this week and last week, members never", async () => {
    const { result } = await renderLoaded();
    expect(getIskurTeamGroupTasks).toHaveBeenCalledWith(GROUP_WEEK);
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.canManage).toBe(true);
    expect((await renderLoaded("2026-11-30")).result.current.canManage).toBe(
      true,
    );
    expect((await renderLoaded("2026-11-23")).result.current.canManage).toBe(
      false,
    );

    vi.mocked(getIskurTeamGroupTasks).mockResolvedValue(
      createIskurTeamGroupTasks({ canManage: false }),
    );
    expect((await renderLoaded()).result.current.canManage).toBe(false);
  });

  it("marks a task done with its output once it has one", async () => {
    const answered = createIskurTeamGroupTasks({
      tasks: [createIskurTeamGroupTask({ done: true, outputNote: "Drive" })],
    });
    vi.mocked(markIskurGroupTaskDone).mockResolvedValue(answered);
    const { result, queryClient } = await renderLoaded();

    act(() => result.current.startDone(result.current.tasks[0]!));
    expect(result.current.completing?.id).toBe(GROUP_TASK_ID);
    // The task asks for an output, so an empty form cannot be sent.
    expect(result.current.canSubmitDone).toBe(false);
    act(() => result.current.setOutputNote(" Drive "));
    act(() => result.current.setOutputLink(""));
    expect(result.current.canSubmitDone).toBe(true);
    act(() => result.current.submitDone());

    await waitFor(() => expect(result.current.completing).toBeNull());
    expect(markIskurGroupTaskDone).toHaveBeenCalledWith(GROUP_TASK_ID, {
      outputLink: null,
      outputNote: "Drive",
    });
    expect(
      queryClient.getQueryData(iskurTeamGroupTasksQueryKey(GROUP_WEEK)),
    ).toEqual(answered);
    expect(result.current.doneForm).toEqual({ outputLink: "", outputNote: "" });
    expect(lastToast()).toBe(
      "Görev ekibin için tamamlandı olarak işaretlendi.",
    );
  });

  it("keeps the dialog with the backend's refusal, and closes it on demand", async () => {
    vi.mocked(markIskurGroupTaskDone).mockRejectedValue(
      new ClientApiError("Bağlantı https:// ile başlamalı.", 400),
    );
    const { result } = await renderLoaded();
    act(() => result.current.startDone(result.current.tasks[0]!));
    act(() => result.current.setOutputLink("http://x"));
    act(() => result.current.submitDone());
    await waitFor(() =>
      expect(lastToast()).toBe("Bağlantı https:// ile başlamalı."),
    );
    expect(result.current.completing).not.toBeNull();
    act(() => result.current.closeDone());
    expect(result.current.completing).toBeNull();
    expect(result.current.doneForm.outputLink).toBe("");
  });

  it("opens a done task again, and says when that fails", async () => {
    vi.mocked(reopenIskurGroupTask)
      .mockResolvedValueOnce(createIskurTeamGroupTasks())
      .mockRejectedValueOnce(new Error("olmadı"));
    const { result } = await renderLoaded();
    const task = result.current.tasks[0]!;
    act(() => result.current.reopen(task));
    await waitFor(() => expect(lastToast()).toBe("Görev yeniden açıldı."));
    expect(reopenIskurGroupTask).toHaveBeenCalledWith(GROUP_TASK_ID);
    act(() => result.current.reopen(task));
    await waitFor(() => expect(lastToast()).toBe("olmadı"));
  });

  it("hands back a load failure", async () => {
    vi.mocked(getIskurTeamGroupTasks).mockRejectedValue(new Error("olmadı"));
    const { wrapper } = queryWrapper();
    const { result } = renderHook(
      () => useIskurTeamGroupTasks(GROUP_WEEK, true),
      { wrapper },
    );
    await waitFor(() => expect(result.current.loadError).not.toBeNull());
    expect(result.current.tasks).toEqual([]);
    expect(result.current.canManage).toBe(false);
  });
});
