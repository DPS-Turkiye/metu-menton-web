import { describe, expect, it } from "vitest";

import { ProgramFeature } from "@/interfaces/program";
import {
  announcementThreads,
  iskurChannelsHref,
  shownAnnouncementThread,
  studentAnnouncementsHref,
} from "@/lib/program-announcements";
import { expectLength } from "@test/fixtures/list-assertions";
import { programAnnouncement } from "@test/fixtures/program-announcements";

describe("program announcement helpers", () => {
  it("groups a viewer's announcements into one thread per program", () => {
    const threads = announcementThreads([
      programAnnouncement({ id: "a3", createdAt: "2026-09-27T10:00:00Z" }),
      programAnnouncement({
        id: "b1",
        programId: "program-2",
        programName: "Bilkent Cyberpark",
      }),
      programAnnouncement({ id: "a1", createdAt: "2026-09-20T10:00:00Z" }),
    ]);

    expect(threads.map((thread) => thread.programName)).toEqual([
      "METU Stars 2026",
      "Bilkent Cyberpark",
    ]);
    expectLength(threads, 2);
    expect(threads[0].latest?.id).toBe("a3");
    expect(threads[0].announcements.map((item) => item.id)).toEqual([
      "a3",
      "a1",
    ]);
  });

  it("links a student to a program's Duyurular and a coordinator to İŞKUR's Genel Duyurular", () => {
    expect(studentAnnouncementsHref("a b")).toBe(
      "/student/messages?announcements=a%20b",
    );
    expect(
      iskurChannelsHref({
        id: "p1",
        features: [ProgramFeature.PeerMentoring, ProgramFeature.Iskur],
      }),
    ).toBe("/coordinator/programs/p1/iskur/messages");
    expect(
      iskurChannelsHref({ id: "p1", features: [ProgramFeature.PeerMentoring] }),
    ).toBeNull();
    expect(iskurChannelsHref({ id: "p1" })).toBeNull();
  });

  it("shows the opened thread, else the first one only to a student without channels", () => {
    const threads = announcementThreads([
      programAnnouncement({ programId: "p1" }),
      programAnnouncement({ id: "b", programId: "p2" }),
    ]);
    const [first, second] = threads;
    expect(shownAnnouncementThread({ threads, active: second! }, true)).toBe(
      second,
    );
    expect(shownAnnouncementThread({ threads, active: null }, false)).toBe(
      first,
    );
    expect(shownAnnouncementThread({ threads, active: null }, true)).toBeNull();
    expect(
      shownAnnouncementThread({ threads: [], active: null }, false),
    ).toBeNull();
  });
});
