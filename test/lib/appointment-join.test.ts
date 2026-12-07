import { afterEach, describe, expect, it, vi } from "vitest";

import { AppointmentStatus } from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import {
  appointmentJoin,
  awaitsMeetLink,
  meetLinkPolling,
} from "@/lib/appointment-join";
import { POLL_INTERVAL } from "@/lib/poll";
import { peerAppointment } from "@test/fixtures/student-appointments";

const LINK = "https://meet.google.com/abc-defg-hij";
const session = peerAppointment({
  status: AppointmentStatus.Confirmed,
  format: PeerMeetingFormat.Online,
  onlineUrl: LINK,
  startsAt: "2026-11-10T11:00:00.000Z",
  endsAt: "2026-11-10T11:45:00.000Z",
});
const at = (iso: string) => new Date(iso);

describe("appointmentJoin", () => {
  it("shows the link of a confirmed session well ahead, not yet highlighted", () => {
    expect(appointmentJoin(session, at("2026-11-09T09:00:00.000Z"))).toEqual({
      href: LINK,
      live: false,
    });
    expect(appointmentJoin(session, at("2026-11-10T10:44:59.000Z"))?.live).toBe(
      false,
    );
  });

  it("highlights it from 15 minutes before the start until the end", () => {
    expect(appointmentJoin(session, at("2026-11-10T10:45:00.000Z"))?.live).toBe(
      true,
    );
    expect(appointmentJoin(session, at("2026-11-10T11:44:00.000Z"))?.live).toBe(
      true,
    );
    expect(appointmentJoin(session, at("2026-11-10T11:45:00.000Z"))).toBeNull();
  });

  it("offers nothing without a web link, before confirmation or face to face", () => {
    const now = at("2026-11-10T11:00:00.000Z");
    expect(appointmentJoin({ ...session, onlineUrl: null }, now)).toBeNull();
    expect(
      appointmentJoin({ ...session, onlineUrl: "abc-defg-hij" }, now),
    ).toBeNull();
    expect(
      appointmentJoin({ ...session, status: AppointmentStatus.Pending }, now),
    ).toBeNull();
    expect(
      appointmentJoin({ ...session, format: PeerMeetingFormat.InPerson }, now),
    ).toBeNull();
  });

  it("keeps the link of an Office Hours slot that names no format", () => {
    expect(
      appointmentJoin(
        { ...session, format: null },
        at("2026-11-10T11:00:00.000Z"),
      ),
    ).toEqual({ href: LINK, live: true });
  });
});

describe("awaitsMeetLink", () => {
  const waiting = { ...session, onlineUrl: null };
  const now = at("2026-11-10T10:00:00.000Z");

  it("is a confirmed online session ahead or under way without its link", () => {
    expect(awaitsMeetLink(waiting, now)).toBe(true);
    expect(awaitsMeetLink(waiting, at("2026-11-10T11:30:00.000Z"))).toBe(true);
    // Not a web address yet: still waiting.
    expect(awaitsMeetLink({ ...waiting, onlineUrl: "abc-defg-hij" }, now)).toBe(
      true,
    );
  });

  it("is not once the link is in, the session is over, or nothing will come", () => {
    expect(awaitsMeetLink(session, now)).toBe(false);
    expect(awaitsMeetLink(waiting, at("2026-11-10T11:45:00.000Z"))).toBe(false);
    expect(
      awaitsMeetLink({ ...waiting, status: AppointmentStatus.Pending }, now),
    ).toBe(false);
    expect(
      awaitsMeetLink({ ...waiting, format: PeerMeetingFormat.InPerson }, now),
    ).toBe(false);
    expect(awaitsMeetLink({ ...waiting, format: null }, now)).toBe(false);
  });
});

describe("meetLinkPolling", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const poll = meetLinkPolling((data: (typeof session)[]) => data);
  const interval = (data: (typeof session)[] | undefined) =>
    poll.refetchInterval({ state: { data } });

  it("asks again while a session waits on its link, and stops once every link is in", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at("2026-11-10T10:00:00.000Z"));

    expect(interval([session, { ...session, onlineUrl: null }])).toBe(
      POLL_INTERVAL.meetLink,
    );
    expect(interval([session])).toBe(false);
    expect(interval(undefined)).toBe(false);
    expect(poll.meta).toEqual({ polled: true });
  });

  it("waits until a day before the start to ask for a link further off", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const waiting = [{ ...session, onlineUrl: null }];

    vi.setSystemTime(at("2026-11-09T10:59:00.000Z"));
    expect(interval(waiting)).toBe(false);
    vi.setSystemTime(at("2026-11-09T11:00:00.000Z"));
    expect(interval(waiting)).toBe(POLL_INTERVAL.meetLink);
  });

  it("stops once the waiting session is over", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at("2026-11-10T11:45:00.000Z"));

    expect(interval([{ ...session, onlineUrl: null }])).toBe(false);
  });
});
