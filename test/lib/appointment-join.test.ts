import { describe, expect, it } from "vitest";

import { AppointmentStatus } from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { appointmentJoin } from "@/lib/appointment-join";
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
