import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  STUDENT_HOME_QUERY_KEY,
  STUDENT_PROFILE_COMPLETION_HREF,
  useStudentHome,
} from "@/hooks/use-student-home";
import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
} from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { fetchInstitutionRecord } from "@/lib/client/institution";
import {
  getPeerMentoringRequests,
  getPeerMentors,
} from "@/lib/client/peer-mentoring";
import { getStudentHome } from "@/lib/client/student-home";
import { POLL_INTERVAL } from "@/lib/poll";
import {
  PEER_MENTORS_FIXTURE,
  peerMentoringRequestsFixture,
} from "@test/fixtures/peer-mentoring";
import {
  APPOINTMENTS_NOW,
  peerAppointment,
} from "@test/fixtures/student-appointments";
import { STUDENT_RECORD } from "@test/fixtures/student-home";
import { setOfficeHoursOpen } from "@test/mocks/office-hours-open";
import { createTestQueryClient, InLocale } from "@test/test-utils";

vi.mock(
  "@/hooks/use-office-hours-open",
  () => import("@test/mocks/office-hours-open"),
);
vi.mock("@/lib/client/student-home", () => ({ getStudentHome: vi.fn() }));
vi.mock("@/lib/client/institution", () => ({
  fetchInstitutionRecord: vi.fn(),
  fetchInstitutionAdvisees: vi.fn(),
}));
vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerMentors: vi.fn(),
  getPeerMentoringRequests: vi.fn(),
  getPeerCategories: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      <InLocale locale="tr">{children}</InLocale>
    </QueryClientProvider>
  );
}

const confirmed = peerAppointment({
  startsAt: "2026-11-10T08:00:00.000Z",
  endsAt: "2026-11-10T08:30:00.000Z",
});
const pending = peerAppointment({
  id: "pending",
  requestId: null,
  kind: AppointmentKind.OfficeHours,
  category: null,
  status: AppointmentStatus.Pending,
  startsAt: "2026-11-13T08:00:00.000Z",
  endsAt: "2026-11-13T08:30:00.000Z",
});
/** A sent peer request at its held time: Ana Sayfa lists it with the peer requests, not as an appointment. */
const sentPeerRequest = peerAppointment({
  id: "request-1",
  status: AppointmentStatus.Pending,
  startsAt: "2026-11-11T08:00:00.000Z",
  endsAt: "2026-11-11T08:45:00.000Z",
  onlineUrl: null,
});

beforeEach(() => {
  setOfficeHoursOpen(true);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(APPOINTMENTS_NOW);
  vi.mocked(getStudentHome)
    .mockReset()
    .mockResolvedValue({
      profileCompleted: false,
      appointments: [sentPeerRequest, pending, confirmed],
    });
  vi.mocked(fetchInstitutionRecord)
    .mockReset()
    .mockResolvedValue(STUDENT_RECORD);
  vi.mocked(getPeerMentors).mockReset().mockResolvedValue(PEER_MENTORS_FIXTURE);
  vi.mocked(getPeerMentoringRequests)
    .mockReset()
    .mockResolvedValue(peerMentoringRequestsFixture());
});

describe("useStudentHome", () => {
  it("asks for Ana Sayfa's appointments with Office Hours only while it is open", async () => {
    const open = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(open.result.current.ready).toBe(true));
    expect(getStudentHome).toHaveBeenLastCalledWith(true);

    setOfficeHoursOpen(false);
    const closed = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(closed.result.current.ready).toBe(true));
    expect(getStudentHome).toHaveBeenLastCalledWith(false);
  });

  it("waits for the session before asking for anything", () => {
    setOfficeHoursOpen(false, false);
    renderHook(() => useStudentHome(), { wrapper });
    expect(getStudentHome).not.toHaveBeenCalled();
  });

  it("greets the student by first name and finds the advisor", async () => {
    const { result } = renderHook(() => useStudentHome(), { wrapper });
    expect(result.current.greeting).toBeNull();
    await waitFor(() => expect(result.current.name).toBe("Ayşe"));

    // 12:00 in Istanbul.
    expect(result.current.greeting).toBe("İyi günler");
    expect(result.current.advisor?.fullName).toBe("Elif Şahin");
  });

  it("splits what is ahead into the next session, confirmed ones and requests", async () => {
    const { result } = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    await waitFor(() => expect(result.current.peerRequests).toHaveLength(1));

    expect(result.current.next?.id).toBe(confirmed.id);
    expect(result.current.confirmedCount).toBe(1);
    // The sent peer request is counted once, among the peer requests.
    expect(result.current.awaiting.map((item) => item.id)).toEqual(["pending"]);
    expect(result.current.requestCount).toBe(2);
  });

  it("works out the next session's length, join button and the mentor's link field", async () => {
    vi.mocked(getStudentHome).mockResolvedValue({
      profileCompleted: true,
      appointments: [
        peerAppointment({
          side: AppointmentSide.Mentor,
          // Ten minutes after APPOINTMENTS_NOW: the join button is the main action already.
          startsAt: "2026-11-09T09:10:00.000Z",
          endsAt: "2026-11-09T09:55:00.000Z",
        }),
      ],
    });
    const { result } = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(result.current.next).not.toBeNull());

    expect(result.current.nextMinutes).toBe(45);
    expect(result.current.nextJoin).toEqual({
      href: "https://meet.google.com/abc-defg-hij",
      live: true,
    });
    expect(result.current.nextCanSetLink).toBe(true);
  });

  it("offers no join button or link field for a session in person, or without a next one", async () => {
    vi.mocked(getStudentHome).mockResolvedValue({
      profileCompleted: true,
      appointments: [
        peerAppointment({
          format: PeerMeetingFormat.InPerson,
          place: "Kütüphane",
        }),
      ],
    });
    const { result } = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(result.current.next).not.toBeNull());
    expect(result.current.nextJoin).toBeNull();
    expect(result.current.nextCanSetLink).toBe(false);

    vi.mocked(getStudentHome).mockResolvedValue({
      profileCompleted: true,
      appointments: [],
    });
    const empty = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(empty.result.current.ready).toBe(true));
    expect(empty.result.current.nextMinutes).toBeNull();
    expect(empty.result.current.nextJoin).toBeNull();
    expect(empty.result.current.nextCanSetLink).toBe(false);
  });

  it("polls while the next online session waits on its link, and tells only the mentee the button follows", async () => {
    const queryClient = createTestQueryClient();
    const withClient = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <InLocale locale="tr">{children}</InLocale>
      </QueryClientProvider>
    );
    // Three hours after APPOINTMENTS_NOW: within the day before the start, so the link is polled for.
    const waiting = peerAppointment({
      onlineUrl: null,
      startsAt: "2026-11-09T12:00:00.000Z",
      endsAt: "2026-11-09T12:45:00.000Z",
    });
    vi.mocked(getStudentHome).mockResolvedValue({
      profileCompleted: true,
      appointments: [waiting],
    });
    const mentee = renderHook(() => useStudentHome(), { wrapper: withClient });
    await waitFor(() => expect(mentee.result.current.next).not.toBeNull());

    expect(mentee.result.current.nextAwaitsLink).toBe(true);
    const query = queryClient
      .getQueryCache()
      .find({ queryKey: [...STUDENT_HOME_QUERY_KEY, true] });
    const interval = query?.observers[0]?.options.refetchInterval;
    expect(typeof interval === "function" && query && interval(query)).toBe(
      POLL_INTERVAL.meetLink,
    );

    vi.mocked(getStudentHome).mockResolvedValue({
      profileCompleted: true,
      appointments: [{ ...waiting, side: AppointmentSide.Mentor }],
    });
    const mentor = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(mentor.result.current.next).not.toBeNull());
    // The peer mentor sees the link field instead, and once the session is under way, neither.
    expect(mentor.result.current.nextAwaitsLink).toBe(false);
    expect(mentor.result.current.nextCanSetLink).toBe(true);

    vi.mocked(getStudentHome).mockResolvedValue({
      profileCompleted: true,
      appointments: [
        {
          ...waiting,
          side: AppointmentSide.Mentor,
          startsAt: "2026-11-09T08:50:00.000Z",
          endsAt: "2026-11-09T09:35:00.000Z",
        },
      ],
    });
    const underWay = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(underWay.result.current.next).not.toBeNull());
    expect(underWay.result.current.nextAwaitsLink).toBe(false);
    expect(underWay.result.current.nextCanSetLink).toBe(false);
  });

  it("sends an unfinished profile to the completion steps and asks the unfiltered mentor list", async () => {
    const { result } = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    await waitFor(() => expect(result.current.mentors).not.toHaveLength(0));

    expect(result.current.profileHref).toBe(STUDENT_PROFILE_COMPLETION_HREF);
    expect(getPeerMentors).toHaveBeenCalledWith({ category: null, query: "" });
    expect(result.current.mentors.every((mentor) => !mentor.capacityFull)).toBe(
      true,
    );
  });

  it("opens Profilim once the profile is done", async () => {
    vi.mocked(getStudentHome).mockResolvedValue({
      profileCompleted: true,
      appointments: [],
    });
    const { result } = renderHook(() => useStudentHome(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));

    expect(result.current.profileHref).toBe("/student/profile");
    expect(result.current.next).toBeNull();
  });
});
