import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  iskurGroupTasksQueryKey,
  useIskurGroupTasks,
} from "@/hooks/use-iskur-group-tasks";
import { IskurGroupTaskScope } from "@/interfaces/iskur-group-tasks";
import { IskurTaskKind } from "@/interfaces/iskur-tasks";
import { ClientApiError } from "@/lib/client/api";
import {
  copyIskurGroupTasks,
  createIskurGroupTask,
  deleteIskurGroupTask,
  editIskurGroupTask,
  getIskurGroupTasks,
} from "@/lib/client/iskur-group-tasks";
import { useToastStore } from "@/stores/toast-store";
import {
  createIskurGroupTasks,
  GROUP_TASK_ID,
  GROUP_WEEK,
  createIskurGroupTask as groupTask,
} from "@test/fixtures/iskur-group-tasks";
import { queryWrapper } from "@test/fixtures/query-wrapper";
import { freezeDate } from "@test/test-utils";

vi.mock("@/lib/client/iskur-group-tasks", () => ({
  copyIskurGroupTasks: vi.fn(),
  createIskurGroupTask: vi.fn(),
  deleteIskurGroupTask: vi.fn(),
  editIskurGroupTask: vi.fn(),
  getIskurGroupTasks: vi.fn(),
}));

const PROGRAM = "program1";
const UNIT = {
  scope: IskurGroupTaskScope.Unit,
  targetId: "unit1",
  name: "Kreatif ve Dijital Üretim",
};
const lastToast = () => useToastStore.getState().toasts.at(-1)?.message;

async function renderLoaded() {
  const { queryClient, wrapper } = queryWrapper();
  const view = renderHook(() => useIskurGroupTasks(PROGRAM), { wrapper });
  await waitFor(() => expect(view.result.current.isLoading).toBe(false));
  return { ...view, queryClient };
}

describe("useIskurGroupTasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // A Tuesday, so this week is GROUP_WEEK.
    freezeDate("2026-12-08T10:00:00Z");
    vi.mocked(getIskurGroupTasks).mockImplementation((_program, weekStart) =>
      Promise.resolve(
        createIskurGroupTasks({
          weekStart,
          editable: weekStart >= GROUP_WEEK,
          tasks: weekStart === GROUP_WEEK ? [groupTask()] : [],
        }),
      ),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads this week and moves between weeks", async () => {
    const { result } = await renderLoaded();
    expect(getIskurGroupTasks).toHaveBeenCalledWith(PROGRAM, GROUP_WEEK);
    expect(result.current.weekStart).toBe(GROUP_WEEK);
    expect(result.current.isThisWeek).toBe(true);
    expect(result.current.editable).toBe(true);
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.dueRange).toEqual({
      min: "2026-12-07",
      max: "2026-12-13",
    });

    act(() => result.current.previousWeek());
    await waitFor(() => expect(result.current.tasks).toHaveLength(0));
    expect(result.current.weekStart).toBe("2026-11-30");
    expect(result.current.isThisWeek).toBe(false);
    expect(result.current.editable).toBe(false);
    act(() => result.current.nextWeek());
    expect(result.current.weekStart).toBe(GROUP_WEEK);
  });

  it("gives a unit a task, caches the answer and closes the dialog", async () => {
    const answered = createIskurGroupTasks({
      tasks: [groupTask(), groupTask({ id: "second", title: "Afiş" })],
    });
    vi.mocked(createIskurGroupTask).mockResolvedValue(answered);
    const { result, queryClient } = await renderLoaded();

    act(() => result.current.open(UNIT));
    expect(result.current.dialogTarget).toEqual(UNIT);
    expect(result.current.editing).toBe(false);
    expect(result.current.canSubmit).toBe(false);
    act(() => result.current.setTitle("  Afiş  "));
    act(() => result.current.setKind(IskurTaskKind.Event));
    act(() => result.current.setDueDate("2026-12-10"));
    act(() => result.current.setNeedsOutput(true));
    act(() => result.current.setDescription(" A3 "));
    act(() => result.current.moreTime());
    act(() => result.current.lessTime());
    act(() => result.current.lessTime());
    expect(result.current.form.estimatedMinutes).toBe(90);
    expect(result.current.canSubmit).toBe(true);

    act(() => result.current.submit());
    await waitFor(() => expect(result.current.dialogTarget).toBeNull());
    expect(createIskurGroupTask).toHaveBeenCalledWith(PROGRAM, {
      scope: IskurGroupTaskScope.Unit,
      targetId: "unit1",
      weekStart: GROUP_WEEK,
      title: "Afiş",
      kind: IskurTaskKind.Event,
      estimatedMinutes: 90,
      dueDate: "2026-12-10",
      needsOutput: true,
      description: "A3",
    });
    expect(
      queryClient.getQueryData(iskurGroupTasksQueryKey(PROGRAM, GROUP_WEEK)),
    ).toEqual(answered);
    expect(lastToast()).toBe("Görev verildi; liderlere bildirildi.");
  });

  it("opens on this week when a past week is shown", async () => {
    const { result } = await renderLoaded();
    act(() => result.current.previousWeek());
    await waitFor(() => expect(result.current.loadingWeek).toBe(false));
    expect(result.current.editable).toBe(false);
    act(() => result.current.open(UNIT));
    expect(result.current.weekStart).toBe(GROUP_WEEK);
    expect(result.current.dialogTarget).toEqual(UNIT);
  });

  it("offers no task while another week loads, and never opens on a week not there yet", async () => {
    const { result } = await renderLoaded();
    vi.mocked(getIskurGroupTasks).mockImplementationOnce(
      () =>
        new Promise(() => {
          // The earlier week never answers here.
        }),
    );
    act(() => result.current.previousWeek());
    expect(result.current.loadingWeek).toBe(true);
    expect(result.current.canGive).toBe(false);
    act(() => result.current.open(UNIT));
    expect(result.current.weekStart).toBe(GROUP_WEEK);
  });

  it("says this week could not be loaded while another week is shown", async () => {
    vi.mocked(getIskurGroupTasks).mockImplementation((_program, weekStart) =>
      weekStart === GROUP_WEEK
        ? Promise.reject(new ClientApiError("olmadı", 500))
        : Promise.resolve(
            createIskurGroupTasks({ weekStart, editable: false }),
          ),
    );
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurGroupTasks(PROGRAM), {
      wrapper,
    });
    await waitFor(() =>
      expect(result.current.thisWeekError).toBeInstanceOf(ClientApiError),
    );
    act(() => result.current.previousWeek());
    await waitFor(() => expect(result.current.loadError).toBeNull());
    expect(result.current.thisWeekError).toBeInstanceOf(ClientApiError);
    expect(result.current.canGive).toBe(false);
  });

  it("offers tasks only once this week takes them, never in an archived program", async () => {
    const { result } = await renderLoaded();
    expect(result.current.canGive).toBe(true);

    vi.mocked(getIskurGroupTasks).mockResolvedValue(
      createIskurGroupTasks({ editable: false, tasks: [] }),
    );
    const { wrapper } = queryWrapper();
    const archived = renderHook(() => useIskurGroupTasks(PROGRAM), {
      wrapper,
    });
    await waitFor(() => expect(archived.result.current.isLoading).toBe(false));
    expect(archived.result.current.canGive).toBe(false);
  });

  it("counts the copied tasks against the week they went to", async () => {
    let answer: (
      value: ReturnType<typeof createIskurGroupTasks>,
    ) => void = () => undefined;
    vi.mocked(copyIskurGroupTasks).mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const { result } = await renderLoaded();
    act(() => result.current.copyPreviousWeek());
    // Moving to last week, which has no tasks, while the copy runs.
    act(() => result.current.previousWeek());
    await waitFor(() => expect(result.current.loadingWeek).toBe(false));
    act(() =>
      answer(
        createIskurGroupTasks({
          tasks: [groupTask(), groupTask({ id: "a" })],
        }),
      ),
    );
    await waitFor(() => expect(lastToast()).toBe("1 görev kopyalandı."));
    expect(copyIskurGroupTasks).toHaveBeenCalledWith(PROGRAM, GROUP_WEEK);
  });

  it("edits a task only once something changed, and can drop the guide", async () => {
    vi.mocked(editIskurGroupTask).mockResolvedValue(createIskurGroupTasks());
    const { result } = await renderLoaded();
    act(() => result.current.startEdit(result.current.tasks[0]!));
    expect(result.current.editing).toBe(true);
    expect(result.current.dialogTarget).toEqual(UNIT);
    expect(result.current.form.title).toBe("Bilim Sohbetleri afişleri");
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.clearEstimate());
    expect(result.current.canSubmit).toBe(true);
    act(() => result.current.submit());
    await waitFor(() => expect(result.current.dialogTarget).toBeNull());
    expect(editIskurGroupTask).toHaveBeenCalledWith(
      PROGRAM,
      GROUP_TASK_ID,
      expect.objectContaining({
        estimatedMinutes: null,
        weekStart: GROUP_WEEK,
      }),
    );
    expect(lastToast()).toBe("Görev güncellendi.");
  });

  it("keeps the dialog open with the backend's refusal", async () => {
    vi.mocked(createIskurGroupTask).mockRejectedValue(
      new ClientApiError("Bu hafta geçti.", 400),
    );
    const { result } = await renderLoaded();
    act(() => result.current.open(UNIT));
    act(() => result.current.setTitle("Afiş"));
    act(() => result.current.submit());
    await waitFor(() => expect(lastToast()).toBe("Bu hafta geçti."));
    expect(result.current.dialogTarget).toEqual(UNIT);
    expect(result.current.form.title).toBe("Afiş");
    act(() => result.current.close());
    expect(result.current.dialogTarget).toBeNull();
    expect(result.current.form.title).toBe("");
  });

  it("removes a task after asking, and says when that fails", async () => {
    vi.mocked(deleteIskurGroupTask).mockResolvedValueOnce(
      createIskurGroupTasks({ tasks: [] }),
    );
    const { result } = await renderLoaded();
    const task = result.current.tasks[0]!;

    act(() => result.current.askDelete(task));
    act(() => result.current.dismissDelete());
    expect(result.current.deleting).toBeNull();

    act(() => result.current.askDelete(task));
    act(() => result.current.confirmDelete());
    await waitFor(() => expect(result.current.tasks).toHaveLength(0));
    expect(deleteIskurGroupTask).toHaveBeenCalledWith(PROGRAM, GROUP_TASK_ID);
    expect(result.current.deleting).toBeNull();
    expect(lastToast()).toBe("Görev silindi.");

    vi.mocked(deleteIskurGroupTask).mockRejectedValueOnce(new Error("x"));
    act(() => result.current.askDelete(task));
    act(() => result.current.confirmDelete());
    await waitFor(() => expect(lastToast()).toBe("x"));
    expect(result.current.deleting).toBeNull();
  });

  it("copies last week's tasks and counts the new ones", async () => {
    vi.mocked(copyIskurGroupTasks)
      .mockResolvedValueOnce(
        createIskurGroupTasks({
          tasks: [groupTask(), groupTask({ id: "a" }), groupTask({ id: "b" })],
        }),
      )
      .mockResolvedValueOnce(
        createIskurGroupTasks({
          tasks: [groupTask(), groupTask({ id: "a" }), groupTask({ id: "b" })],
        }),
      )
      .mockRejectedValueOnce(new Error("olmadı"));
    const { result } = await renderLoaded();

    act(() => result.current.copyPreviousWeek());
    await waitFor(() => expect(result.current.tasks).toHaveLength(3));
    expect(copyIskurGroupTasks).toHaveBeenCalledWith(PROGRAM, GROUP_WEEK);
    expect(lastToast()).toBe("2 görev kopyalandı.");

    act(() => result.current.copyPreviousWeek());
    await waitFor(() =>
      expect(lastToast()).toBe("Kopyalanacak yeni görev yok."),
    );

    act(() => result.current.copyPreviousWeek());
    await waitFor(() => expect(lastToast()).toBe("olmadı"));
  });

  it("keeps the last week read-only while the next one loads", async () => {
    const { result } = await renderLoaded();
    let answer: (
      value: ReturnType<typeof createIskurGroupTasks>,
    ) => void = () => undefined;
    vi.mocked(getIskurGroupTasks).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    act(() => result.current.nextWeek());
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.loadingWeek).toBe(true);
    expect(result.current.editable).toBe(false);
    act(() => answer(createIskurGroupTasks({ weekStart: "2026-12-14" })));
    await waitFor(() => expect(result.current.editable).toBe(true));
    expect(result.current.loadingWeek).toBe(false);
  });

  it("keeps the dialog while a save is on its way", async () => {
    let answer: (
      value: ReturnType<typeof createIskurGroupTasks>,
    ) => void = () => undefined;
    vi.mocked(createIskurGroupTask).mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const { result } = await renderLoaded();
    act(() => result.current.open(UNIT));
    act(() => result.current.setTitle("Afiş"));
    act(() => result.current.submit());
    await waitFor(() => expect(result.current.saving).toBe(true));
    act(() => result.current.close());
    expect(result.current.dialogTarget).toEqual(UNIT);
    act(() => answer(createIskurGroupTasks()));
    await waitFor(() => expect(result.current.dialogTarget).toBeNull());
  });

  it("keeps quiet when a refetch fails over this week's answer", async () => {
    const { result, queryClient } = await renderLoaded();
    vi.mocked(getIskurGroupTasks).mockRejectedValue(
      new ClientApiError("olmadı", 500),
    );
    const key = iskurGroupTasksQueryKey(PROGRAM, GROUP_WEEK);
    await act(() => queryClient.refetchQueries({ queryKey: key }));
    await waitFor(() =>
      expect(queryClient.getQueryState(key)?.status).toBe("error"),
    );
    expect(result.current.thisWeekError).toBeNull();
    expect(result.current.canGive).toBe(true);
  });

  it("hands back a load failure", async () => {
    vi.mocked(getIskurGroupTasks).mockRejectedValue(
      new ClientApiError("olmadı", 500),
    );
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useIskurGroupTasks(PROGRAM), {
      wrapper,
    });
    await waitFor(() => expect(result.current.loadError).not.toBeNull());
    expect(result.current.tasks).toEqual([]);
    expect(result.current.editable).toBe(false);
  });
});
