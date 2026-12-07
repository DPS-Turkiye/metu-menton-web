import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useIskurHours } from "@/hooks/use-iskur-hours";
import { iskurOnboardingQueryKey } from "@/hooks/use-iskur-onboarding";
import type { IskurOnboarding } from "@/interfaces/iskur-onboarding";
import { Weekday } from "@/interfaces/mentor";
import {
  askIskurDayCount,
  changeIskurSchedule,
  getIskurOnboarding,
} from "@/lib/client/iskur-onboarding";
import { useToastStore } from "@/stores/toast-store";
import { completeForm, onboarding } from "@test/fixtures/iskur-onboarding";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/iskur-onboarding", () => ({
  askIskurDayCount: vi.fn(),
  changeIskurSchedule: vi.fn(),
  getIskurOnboarding: vi.fn(),
}));

const lastToast = () => useToastStore.getState().toasts.at(-1)?.message;

/** Placed on three days a week with the fixture's 22.5 hours over Monday to Thursday. */
function placed(weeklyDays = 3): IskurOnboarding {
  const base = onboarding(
    completeForm({ submittedAt: "2026-11-01T10:00:00Z" }),
  );
  return {
    ...base,
    context: { ...base.context, editable: false, placedWeeklyDays: weeklyDays },
  };
}

async function renderLoaded() {
  const { queryClient, wrapper } = queryWrapper();
  const view = renderHook(() => useIskurHours(), { wrapper });
  await waitFor(() => expect(view.result.current.isLoading).toBe(false));
  return { ...view, queryClient };
}

describe("useIskurHours", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurOnboarding).mockResolvedValue(placed());
  });

  it("starts from the saved hours, which already add up, with nothing to save", async () => {
    const { result } = await renderLoaded();
    expect(result.current.placed).toBe(true);
    expect(result.current.placedDays).toBe(3);
    expect(result.current.scheduledDays).toEqual([
      Weekday.Monday,
      Weekday.Tuesday,
      Weekday.Wednesday,
      Weekday.Thursday,
    ]);
    expect(result.current.totalMinutes).toBe(result.current.targetMinutes);
    expect(result.current.matches).toBe(true);
    expect(result.current.changed).toBe(false);
    expect(result.current.canSave).toBe(false);
  });

  it("moves a day to another one and saves the same weekly total", async () => {
    const saved = placed();
    vi.mocked(changeIskurSchedule).mockResolvedValue(saved);
    const { result, queryClient } = await renderLoaded();

    act(() => result.current.removeDay(Weekday.Thursday));
    expect(result.current.matches).toBe(false);
    expect(result.current.canSave).toBe(false);
    act(() => result.current.addDay(Weekday.Friday));
    expect(result.current.rowsOf(Weekday.Friday)).toHaveLength(1);
    expect(result.current.matches).toBe(true);
    expect(result.current.canSave).toBe(true);

    act(() => result.current.save());
    await waitFor(() =>
      expect(lastToast()).toBe(
        "Saatlerin güncellendi; koordinatörüne bildirildi.",
      ),
    );
    const sent = vi.mocked(changeIskurSchedule).mock.calls[0]?.[0];
    expect(sent?.map((range) => range.day)).toEqual([
      Weekday.Monday,
      Weekday.Tuesday,
      Weekday.Wednesday,
      Weekday.Wednesday,
      Weekday.Friday,
    ]);
    expect(sent?.[4]).toEqual({
      day: Weekday.Friday,
      start: "09:00",
      end: "16:30",
    });
    expect(sent?.every((range) => !("key" in range))).toBe(true);
    expect(queryClient.getQueryData(iskurOnboardingQueryKey)).toEqual(saved);
    expect(result.current.changed).toBe(false);
  });

  it("does not save hours that no longer add up, and puts them back on reset", async () => {
    const { result } = await renderLoaded();
    act(() =>
      result.current.removeRange(result.current.rowsOf(Weekday.Monday)[0]!.key),
    );
    expect(result.current.changed).toBe(true);
    expect(result.current.matches).toBe(false);
    act(() => result.current.save());
    expect(changeIskurSchedule).not.toHaveBeenCalled();
    act(() => result.current.reset());
    expect(result.current.changed).toBe(false);
    expect(result.current.rowsOf(Weekday.Monday)).toHaveLength(1);
  });

  it("edits a range's time and flags overlapping ranges on the same day", async () => {
    const { result } = await renderLoaded();
    const [morning] = result.current.rowsOf(Weekday.Wednesday);
    act(() => result.current.updateRange(morning!.key, { end: "15:00" }));
    expect(result.current.rowsOf(Weekday.Wednesday)[0]?.end).toBe("15:00");
    expect(result.current.overlaps).toBe(true);
  });

  it("keeps an edit made while the save is on its way", async () => {
    let finish: (value: IskurOnboarding) => void = () => undefined;
    vi.mocked(changeIskurSchedule).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = await renderLoaded();
    act(() => result.current.removeDay(Weekday.Thursday));
    act(() => result.current.addDay(Weekday.Friday));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.saving).toBe(true));
    const [friday] = result.current.rowsOf(Weekday.Friday);
    act(() => result.current.updateRange(friday!.key, { start: "09:30" }));

    act(() => finish(placed()));
    await waitFor(() => expect(result.current.saving).toBe(false));
    expect(result.current.changed).toBe(true);
    expect(result.current.rowsOf(Weekday.Friday)[0]?.start).toBe("09:30");
  });

  it("tells the intern when the hours could not be saved", async () => {
    vi.mocked(changeIskurSchedule).mockRejectedValue(
      new Error("Kayıt başarısız"),
    );
    const { result } = await renderLoaded();
    act(() => result.current.removeDay(Weekday.Thursday));
    act(() => result.current.addDay(Weekday.Friday));
    act(() => result.current.save());
    await waitFor(() => expect(lastToast()).toBe("Kayıt başarısız"));
    expect(result.current.changed).toBe(true);
  });

  it("asks the coordinators for another day count without changing anything", async () => {
    vi.mocked(askIskurDayCount).mockResolvedValue(undefined);
    const { result } = await renderLoaded();
    expect(result.current.dayOptions).toEqual([1, 2]);
    act(() => result.current.askDayCount());
    expect(askIskurDayCount).not.toHaveBeenCalled();

    act(() => result.current.setWantedDays(2));
    act(() => result.current.askDayCount());
    await waitFor(() =>
      expect(lastToast()).toBe("Talebin koordinatörüne iletildi."),
    );
    expect(askIskurDayCount).toHaveBeenCalledWith(2);
    expect(result.current.wantedDays).toBeNull();
    expect(result.current.placedDays).toBe(3);
  });

  it("keeps the hours on screen when a background reload fails", async () => {
    vi.mocked(getIskurOnboarding)
      .mockResolvedValueOnce(placed())
      .mockRejectedValue(new Error("Sunucuya ulaşılamadı"));
    const { result, queryClient } = await renderLoaded();
    await act(() =>
      queryClient.refetchQueries({ queryKey: iskurOnboardingQueryKey }),
    );
    await waitFor(() =>
      expect(queryClient.getQueryState(iskurOnboardingQueryKey)?.status).toBe(
        "error",
      ),
    );
    expect(result.current.loadError).toBeNull();
    expect(result.current.placed).toBe(true);
  });

  it("shows the error when the hours never loaded", async () => {
    vi.mocked(getIskurOnboarding).mockRejectedValue(
      new Error("Sunucuya ulaşılamadı"),
    );
    const { result } = await renderLoaded();
    expect(result.current.loadError?.message).toBe("Sunucuya ulaşılamadı");
  });

  it("has no day count, target or saved hours before placement", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding());
    const { result } = await renderLoaded();
    expect(result.current.placedDays).toBeNull();
    expect(result.current.targetMinutes).toBe(0);
    expect(result.current.matches).toBe(false);
    expect(result.current.dayOptions).toEqual([1, 2, 3]);
  });

  it("is not placed while a coordinator placed the intern before the form was sent", async () => {
    const base = onboarding();
    vi.mocked(getIskurOnboarding).mockResolvedValue({
      ...base,
      context: { ...base.context, editable: true, placedWeeklyDays: 3 },
    });
    const { result } = await renderLoaded();
    expect(result.current.placedDays).toBe(3);
    expect(result.current.placed).toBe(false);
  });

  it("is not placed while the form is still the way to change the hours", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding());
    const { result } = await renderLoaded();
    expect(result.current.placed).toBe(false);
  });
});
