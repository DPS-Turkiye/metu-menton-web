import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCoordinatorWarnings } from "@/hooks/use-coordinator-warnings";
import { CoordinatorWarningKind } from "@/interfaces/coordinator-warning";
import { ToastTone } from "@/interfaces/toast";
import {
  getCoordinatorWarnings,
  handleCoordinatorWarning,
} from "@/lib/client/coordinator-warnings";
import { useToastStore } from "@/stores/toast-store";
import { createCoordinatorWarning } from "@test/fixtures/coordinator-warnings";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/coordinator-warnings", () => ({
  getCoordinatorWarnings: vi.fn(),
  handleCoordinatorWarning: vi.fn(),
}));

const noShow = createCoordinatorWarning({
  kind: CoordinatorWarningKind.NoShow,
  programId: "p2",
  count: 2,
});

describe("useCoordinatorWarnings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useToastStore.setState({ toasts: [] });
  });

  it("groups the warnings, names programs when there are several, and links to each person", async () => {
    vi.mocked(getCoordinatorWarnings).mockResolvedValue([
      noShow,
      createCoordinatorWarning(),
    ]);
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useCoordinatorWarnings(null, true), {
      wrapper,
    });

    await waitFor(() => expect(result.current.groups).toHaveLength(2));
    expect(getCoordinatorWarnings).toHaveBeenCalledWith(null);
    expect(result.current.groups.map((group) => group.kind)).toEqual([
      CoordinatorWarningKind.InactiveStudent,
      CoordinatorWarningKind.NoShow,
    ]);
    expect(result.current.namePrograms).toBe(true);
    expect(result.current.messageHref(noShow)).toBe(
      "/coordinator/messages?program=p2&student=student-1",
    );
  });

  it("asks nothing where the ODTÜ features do not run, and reports a failed read", async () => {
    const { wrapper } = queryWrapper();
    const off = renderHook(() => useCoordinatorWarnings("p1", false), {
      wrapper,
    });
    expect(off.result.current.groups).toEqual([]);
    expect(getCoordinatorWarnings).not.toHaveBeenCalled();

    vi.mocked(getCoordinatorWarnings).mockRejectedValue(new Error("down"));
    const on = renderHook(() => useCoordinatorWarnings("p1", true), {
      wrapper,
    });
    await waitFor(() => expect(on.result.current.error?.message).toBe("down"));
    expect(getCoordinatorWarnings).toHaveBeenCalledWith("p1");
  });

  it("marks a warning as handled and reads the list again", async () => {
    vi.mocked(getCoordinatorWarnings).mockResolvedValue([noShow]);
    vi.mocked(handleCoordinatorWarning).mockResolvedValue(null);
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useCoordinatorWarnings(null, true), {
      wrapper,
    });
    await waitFor(() => expect(result.current.groups).toHaveLength(1));

    act(() => result.current.markHandled(noShow));

    await waitFor(() =>
      expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
        message: "Uyarı 7 gün gizlendi.",
        tone: ToastTone.Success,
      }),
    );
    expect(handleCoordinatorWarning).toHaveBeenCalledWith({
      programId: "p2",
      kind: CoordinatorWarningKind.NoShow,
      subjectKey: "student-1",
    });
    await waitFor(() =>
      expect(getCoordinatorWarnings).toHaveBeenCalledTimes(2),
    );
  });

  it("says when a warning could not be marked and reads the list again", async () => {
    vi.mocked(getCoordinatorWarnings).mockResolvedValue([noShow]);
    vi.mocked(handleCoordinatorWarning).mockRejectedValue(new Error("x"));
    const { wrapper } = queryWrapper();
    const { result } = renderHook(() => useCoordinatorWarnings(null, true), {
      wrapper,
    });
    await waitFor(() => expect(result.current.groups).toHaveLength(1));

    act(() => result.current.markHandled(noShow));

    await waitFor(() =>
      expect(useToastStore.getState().toasts.at(-1)?.tone).toBe(
        ToastTone.Error,
      ),
    );
    // The warning may already be gone, so the list is read again.
    await waitFor(() =>
      expect(getCoordinatorWarnings).toHaveBeenCalledTimes(2),
    );
  });
});
