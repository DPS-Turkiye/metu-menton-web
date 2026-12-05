import { describe, expect, it } from "vitest";

import { AppointmentSide, AppointmentStatus } from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import {
  canSetSessionLink,
  hasSessionRecording,
  isGoogleMeetLink,
  sessionRecordingHref,
} from "@/lib/session-recording";
import { peerAppointment } from "@test/fixtures/student-appointments";

const BEFORE = new Date("2026-11-12T07:00:00.000Z");

describe("isGoogleMeetLink", () => {
  it.each([
    "https://meet.google.com/abc-defg-hij",
    " meet.google.com/abc-defg-hij ",
    "https://meet.google.com/abc-defg-hij?authuser=0",
  ])("takes %s", (link) => {
    expect(isGoogleMeetLink(link)).toBe(true);
  });

  it.each([
    "https://zoom.us/j/123",
    "https://meet.google.com/abc",
    "https://meet.google.com.evil.test/abc-defg-hij",
    "http://meet.google.com/abc-defg-hij",
    "",
  ])("refuses %s", (link) => {
    expect(isGoogleMeetLink(link)).toBe(false);
  });
});

it("points at the session's recording page", () => {
  expect(sessionRecordingHref("meeting 1")).toBe(
    "/student/appointments/meeting%201/recording",
  );
});

describe("canSetSessionLink", () => {
  const mine = peerAppointment({ side: AppointmentSide.Mentor });

  it("lets the peer mentor set the link of an online session still ahead", () => {
    expect(canSetSessionLink(mine, BEFORE)).toBe(true);
  });

  it("not for the student, a face-to-face, cancelled or started session", () => {
    expect(canSetSessionLink(peerAppointment(), BEFORE)).toBe(false);
    expect(
      canSetSessionLink(
        { ...mine, format: PeerMeetingFormat.InPerson },
        BEFORE,
      ),
    ).toBe(false);
    expect(
      canSetSessionLink(
        { ...mine, status: AppointmentStatus.Cancelled },
        BEFORE,
      ),
    ).toBe(false);
    expect(canSetSessionLink(mine, new Date(mine.startsAt))).toBe(false);
  });
});

it("knows when a transcript or report is stored", () => {
  const recording = {
    changeable: false,
    mine: true,
    theirs: true,
    transcriptReady: false,
    reportReady: false,
  };
  expect(hasSessionRecording(peerAppointment())).toBe(false);
  expect(hasSessionRecording(peerAppointment({ recording }))).toBe(false);
  expect(
    hasSessionRecording(
      peerAppointment({ recording: { ...recording, reportReady: true } }),
    ),
  ).toBe(true);
});
