import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  STUDENT_APPOINTMENTS_QUERY_KEY,
  useStudentAppointments,
} from "@/hooks/use-student-appointments";
import {
  AppointmentSide,
  AppointmentStatus,
  type Appointment,
} from "@/interfaces/appointment";
import { getStudentAppointments } from "@/lib/client/student-appointments";
import { POLL_INTERVAL } from "@/lib/poll";
import {
  AppointmentRequestGroup,
  AppointmentsTab,
  AppointmentsView,
} from "@/types/student-appointments";
import {
  APPOINTMENTS_NOW,
  peerAppointment,
  STUDENT_APPOINTMENTS,
} from "@test/fixtures/student-appointments";
import { setOfficeHoursOpen } from "@test/mocks/office-hours-open";
import { createTestQueryClient } from "@test/test-utils";

vi.mock(
  "@/hooks/use-office-hours-open",
  () => import("@test/mocks/office-hours-open"),
);
vi.mock("@/lib/client/student-appointments", () => ({
  getStudentAppointments: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

const request = peerAppointment({
  id: "request",
  status: AppointmentStatus.Pending,
  startsAt: "2026-11-10T09:00:00.000Z",
  endsAt: "2026-11-10T09:30:00.000Z",
});

beforeEach(() => {
  setOfficeHoursOpen(true);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(APPOINTMENTS_NOW);
  vi.mocked(getStudentAppointments)
    .mockReset()
    .mockResolvedValue([...STUDENT_APPOINTMENTS, request]);
});

afterEach(() => {
  vi.useRealTimers();
});

async function loaded(options?: Parameters<typeof useStudentAppointments>[0]) {
  const hook = renderHook(() => useStudentAppointments(options), { wrapper });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

describe("useStudentAppointments", () => {
  it("asks again while a confirmed online session waits on its link, and not once every link is in", async () => {
    const queryClient = createTestQueryClient();
    const withClient = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const interval = () => {
      const query = queryClient
        .getQueryCache()
        .find({ queryKey: [...STUDENT_APPOINTMENTS_QUERY_KEY, true] });
      const option = query?.observers[0]?.options.refetchInterval;
      return typeof option === "function" && query ? option(query) : option;
    };
    vi.mocked(getStudentAppointments).mockResolvedValue([
      // Three hours after APPOINTMENTS_NOW: within the day before the start, so the link is polled for.
      peerAppointment({
        status: AppointmentStatus.Confirmed,
        onlineUrl: null,
        startsAt: "2026-11-09T12:00:00.000Z",
        endsAt: "2026-11-09T12:45:00.000Z",
      }),
    ]);
    const hook = renderHook(() => useStudentAppointments(), {
      wrapper: withClient,
    });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(interval()).toBe(POLL_INTERVAL.meetLink);

    vi.mocked(getStudentAppointments).mockResolvedValue([
      peerAppointment({ status: AppointmentStatus.Confirmed }),
    ]);
    act(() => {
      hook.result.current.retry();
    });
    await waitFor(() => expect(interval()).toBe(false));
  });

  it("asks for the Office Hours requests while Office Hours is open", async () => {
    await loaded();
    expect(getStudentAppointments).toHaveBeenCalledWith(true);
  });

  it("leaves the Office Hours requests out while Office Hours is coming soon", async () => {
    setOfficeHoursOpen(false);
    await loaded();
    expect(getStudentAppointments).toHaveBeenCalledWith(false);
    expect(getStudentAppointments).not.toHaveBeenCalledWith(true);
  });

  it("still lists the peer sessions when the session could not be read", async () => {
    setOfficeHoursOpen(false, false, true);
    await loaded();
    expect(getStudentAppointments).toHaveBeenCalledWith(false);
  });

  it("waits for the session before asking for anything", () => {
    setOfficeHoursOpen(false, false);
    renderHook(() => useStudentAppointments(), { wrapper });
    expect(getStudentAppointments).not.toHaveBeenCalled();
  });

  it("opens the list on Yaklaşan with the three tabs filled", async () => {
    const { result } = await loaded();
    expect(result.current.view).toBe(AppointmentsView.List);
    expect(result.current.tab).toBe(AppointmentsTab.Upcoming);
    expect(result.current.tabs[AppointmentsTab.Requests]).toEqual([request]);
    expect(result.current.tabs[AppointmentsTab.Past]).toHaveLength(2);
  });

  it("opens on the tab it is asked to", async () => {
    const { result } = await loaded({ initialTab: AppointmentsTab.Requests });
    expect(result.current.tab).toBe(AppointmentsTab.Requests);
  });

  it("narrows every view with the filter it is given", async () => {
    const asMentee = (item: Appointment) =>
      item.side === AppointmentSide.Mentee;
    const { result } = await loaded({ filter: asMentee });
    expect(
      result.current.tabs[AppointmentsTab.Upcoming].map((item) => item.id),
    ).toEqual(["meeting-1"]);
  });

  it("shows the week around today and opens the detail on its first request", async () => {
    const { result } = await loaded();
    act(() => result.current.setView(AppointmentsView.Week));

    expect(result.current.days).toHaveLength(7);
    expect(result.current.selected?.id).toBe("request");

    const confirmed = result.current.days
      .flatMap((column) => column.items)
      .find((item) => item.id === "meeting-1");
    expect(confirmed).toBeDefined();
    act(() => {
      if (confirmed) result.current.select(confirmed);
    });
    expect(result.current.selected?.id).toBe("meeting-1");
  });

  it("moves the calendar back and forth and returns to today", async () => {
    const { result } = await loaded();
    act(() => result.current.setView(AppointmentsView.Week));
    const start = result.current.days[0]?.day;

    const confirmed = result.current.days
      .flatMap((column) => column.items)
      .find((item) => item.id === "meeting-1");
    act(() => {
      if (confirmed) result.current.select(confirmed);
    });
    act(() => result.current.next());
    expect(result.current.days[0]?.day.getDate()).toBe(
      (start?.getDate() ?? 0) + 7,
    );
    expect(result.current.selected).toBeNull();

    act(() => result.current.previous());
    act(() => result.current.previous());
    act(() => result.current.goToday());
    expect(result.current.days[0]?.day).toEqual(start);
  });

  it("lists a picked day of the month", async () => {
    const { result } = await loaded();
    act(() => result.current.setView(AppointmentsView.Month));
    expect(result.current.month.length % 7).toBe(0);

    act(() => result.current.selectDay(new Date(2026, 10, 12)));
    expect(result.current.selectedDayItems.map((item) => item.id)).toEqual([
      "meeting-1",
    ]);

    act(() => result.current.next());
    expect(result.current.selectedDay).toEqual(new Date(2026, 11, 1));
  });

  it("splits the requests by who answers next", async () => {
    const { result } = await loaded();
    expect(
      result.current.requestGroups[AppointmentRequestGroup.AwaitingThem],
    ).toEqual([request]);
    expect(
      result.current.requestGroups[AppointmentRequestGroup.AwaitingYou],
    ).toEqual([]);
  });

  it("opens the month's picked day in the day view", async () => {
    const { result } = await loaded();
    act(() => result.current.setView(AppointmentsView.Month));
    expect(result.current.summary.waiting).toBe(1);
    act(() => result.current.selectDay(new Date(2026, 10, 12)));
    act(() => result.current.openSelectedDay());
    expect(result.current.view).toBe(AppointmentsView.Day);
    expect(result.current.anchor).toEqual(new Date(2026, 10, 12));
    expect(result.current.selected?.id).toBe("meeting-1");
  });

  it("opens a list tab from the calendar", async () => {
    const { result } = await loaded();
    act(() => result.current.setView(AppointmentsView.Week));
    act(() => result.current.showInList(AppointmentsTab.Past));
    expect(result.current.view).toBe(AppointmentsView.List);
    expect(result.current.tab).toBe(AppointmentsTab.Past);
  });

  it("draws the Şu an line on today's day view only", async () => {
    const { result } = await loaded();
    expect(result.current.nowLine).toBeNull();
    act(() => result.current.setView(AppointmentsView.Day));
    // 09:00Z is 12:00 in Istanbul: three hours below the grid's 09:00 row.
    expect(result.current.nowLine).toBe(3);
    act(() => result.current.next());
    expect(result.current.nowLine).toBeNull();
  });
});
