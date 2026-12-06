import { describe, expect, it } from "vitest";

import {
  AppointmentSide,
  AppointmentStatus,
  type AppointmentRecording,
} from "@/interfaces/appointment";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import {
  canSetSessionLink,
  hasSessionRecording,
  isGoogleMeetLink,
  parseSessionRecording,
  recordingStatusKey,
  sessionRecordingHref,
} from "@/lib/session-recording";
import { peerAppointment } from "@test/fixtures/student-appointments";

const BEFORE = new Date("2026-11-12T07:00:00.000Z");

describe("isGoogleMeetLink", () => {
  it.each([
    "https://meet.google.com/abc-defg-hij",
    " meet.google.com/abc-defg-hij ",
    "https://meet.google.com/abc-defg-hij?authuser=0",
    "https://meet.google.com/abc-defg-hij/",
    "abc-defg-hij",
  ])("takes %s", (link) => {
    expect(isGoogleMeetLink(link)).toBe(true);
  });

  it.each([
    "https://zoom.us/j/123",
    "https://meet.google.com/abc",
    "https://meet.google.com.evil.test/abc-defg-hij",
    "http://meet.google.com/abc-defg-hij",
    "https://meet.google.com/abc-defg-hij/extra",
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

  it("not while the recording bot is in the room", () => {
    const recording = {
      changeable: false,
      withinHours: true,
      sharedRoom: false,
      mine: true,
      theirs: true,
      transcriptReady: false,
      reportReady: false,
      missed: false,
      expired: false,
      stoppable: true,
      stopped: false,
      deletable: true,
      deleted: false,
      transcriptRetrying: false,
      transcriptFailed: false,
    };
    expect(canSetSessionLink({ ...mine, recording }, BEFORE)).toBe(false);
    expect(
      canSetSessionLink(
        {
          ...mine,
          recording: { ...recording, stoppable: false, stopped: true },
        },
        BEFORE,
      ),
    ).toBe(true);
  });
});

it("knows when a transcript or report is stored", () => {
  const recording = {
    changeable: false,
    withinHours: true,
    sharedRoom: false,
    mine: true,
    theirs: true,
    transcriptReady: false,
    reportReady: false,
    missed: false,
    expired: false,
    stoppable: false,
    stopped: false,
    deletable: false,
    deleted: false,
    transcriptRetrying: false,
    transcriptFailed: false,
  };
  expect(hasSessionRecording(peerAppointment())).toBe(false);
  expect(hasSessionRecording(peerAppointment({ recording }))).toBe(false);
  expect(
    hasSessionRecording(
      peerAppointment({ recording: { ...recording, reportReady: true } }),
    ),
  ).toBe(true);
});

describe("recordingStatusKey", () => {
  const ended: AppointmentRecording = {
    changeable: false,
    withinHours: true,
    sharedRoom: false,
    mine: true,
    theirs: true,
    transcriptReady: false,
    reportReady: false,
    missed: false,
    expired: false,
    stoppable: false,
    stopped: false,
    deletable: true,
    deleted: false,
    transcriptRetrying: false,
    transcriptFailed: false,
  };

  it("says a transcript still being fetched or given up on, ahead of a stop", () => {
    expect(recordingStatusKey({ ...ended, transcriptRetrying: true })).toBe(
      "transcriptRetrying",
    );
    expect(
      recordingStatusKey({ ...ended, transcriptFailed: true, stopped: true }),
    ).toBe("transcriptFailed");
    expect(recordingStatusKey({ ...ended, stopped: true })).toBe("stopped");
  });

  it("puts a deletion or the end of retention first, then missed, then whether it was recorded", () => {
    expect(
      recordingStatusKey({ ...ended, deleted: true, transcriptFailed: true }),
    ).toBe("deleted");
    expect(
      recordingStatusKey({ ...ended, expired: true, transcriptRetrying: true }),
    ).toBe("expired");
    expect(recordingStatusKey({ ...ended, missed: true })).toBe("missed");
    expect(recordingStatusKey(ended)).toBe("recorded");
    expect(recordingStatusKey({ ...ended, theirs: false })).toBe("notRecorded");
  });
});

describe("parseSessionRecording", () => {
  const share = {
    meetingId: "meeting-1",
    transcriptPublishedAt: null,
    reportPublishedAt: null,
  };

  it("keeps a well-formed transcript and report", () => {
    const parsed = parseSessionRecording({
      ...share,
      transcript: [{ id: "a", speaker: "Ada", text: "Merhaba", at: "00:01" }],
      report: {
        title: "Görüşme",
        meetingDate: null,
        topic: null,
        summary: "Özet",
        topicsDiscussed: ["Staj"],
        decisions: [],
        actionItems: [{ task: "CV gönder", owner: "Ada", due: null }],
        risksOrBlockers: null,
        nextSteps: ["Tekrar buluş"],
        model: "m",
      },
    });

    expect(parsed.transcript).toEqual([
      { id: "a", speaker: "Ada", text: "Merhaba", at: "00:01" },
    ]);
    expect(parsed.report?.summary).toBe("Özet");
    expect(parsed.report?.actionItems).toEqual([
      { task: "CV gönder", owner: "Ada", due: null },
    ]);
  });

  it("turns mistyped or missing fields into empty ones instead of failing", () => {
    const parsed = parseSessionRecording({
      ...share,
      transcript: [
        { id: "a", speaker: 3, text: "Bir" },
        { id: "a", speaker: "Ada", text: "İki", at: "" },
        { speaker: "Ada", text: "   " },
        "not a line",
      ],
      report: {
        summary: 42,
        topicsDiscussed: ["Staj", 7, ""],
        actionItems: [{ task: "" }, { task: "Ara", owner: 1 }],
      },
    });

    expect(parsed.transcript).toEqual([
      { id: "a", speaker: "", text: "Bir", at: "" },
      { id: "line-1", speaker: "Ada", text: "İki", at: "" },
    ]);
    expect(parsed.report).toMatchObject({
      summary: "",
      topicsDiscussed: ["Staj"],
      decisions: null,
      actionItems: [{ task: "Ara", owner: null, due: null }],
    });
  });

  it("never gives two lines the same id", () => {
    const parsed = parseSessionRecording({
      ...share,
      transcript: [
        { id: "line-1", speaker: "Ada", text: "Bir", at: "" },
        { speaker: "Ada", text: "İki", at: "" },
      ],
      report: null,
    });

    expect(parsed.transcript?.map((line) => line.id)).toEqual([
      "line-1",
      "line-1-1",
    ]);
  });

  it("leaves an absent transcript or report absent, and drops one that isn't the right shape", () => {
    expect(
      parseSessionRecording({ ...share, transcript: null, report: null }),
    ).toMatchObject({ transcript: null, report: null });
    expect(
      parseSessionRecording({ ...share, transcript: "text", report: [] }),
    ).toMatchObject({ transcript: [], report: null });
  });
});
