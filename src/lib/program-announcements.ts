import { ProgramFeature } from "@/interfaces/program";
import type {
  AnnouncementThread,
  ProgramAnnouncement,
} from "@/interfaces/program-announcement";

export const MAX_ANNOUNCEMENT_LENGTH = 2000;

/** The search param that opens one program's Duyurular in the student's Mesajlar (the notification's link). */
export const ANNOUNCEMENTS_PARAM = "announcements";

/** The student's Mesajlar, opened on a program's Duyurular. */
export function studentAnnouncementsHref(programId: string) {
  return `/student/messages?${ANNOUNCEMENTS_PARAM}=${encodeURIComponent(programId)}`;
}

/**
 * An İŞKUR program posts in its Genel Duyurular channel, not here, so its students read announcements in one place;
 * the coordinator is sent to that channel instead.
 */
export function iskurChannelsHref(program: {
  id: string;
  features?: readonly ProgramFeature[] | undefined;
}) {
  return program.features?.includes(ProgramFeature.Iskur)
    ? `/coordinator/programs/${encodeURIComponent(program.id)}/iskur/messages`
    : null;
}

/** A viewer's announcements (newest first) as one thread per program, newest thread first. */
export function announcementThreads(
  announcements: ProgramAnnouncement[],
): AnnouncementThread[] {
  const byProgram = new Map<string, AnnouncementThread>();
  for (const announcement of announcements) {
    const thread = byProgram.get(announcement.programId) ?? {
      programId: announcement.programId,
      programName: announcement.programName ?? "Program",
      latest: announcement,
      announcements: [],
    };
    thread.announcements.push(announcement);
    byProgram.set(announcement.programId, thread);
  }
  return [...byProgram.values()];
}

/**
 * The Duyurular thread the student's Mesajlar shows: the one they opened, else, for a student with no channels, the
 * first one, so the screen is never empty while there is something to read.
 */
export function shownAnnouncementThread(
  announcements: {
    threads: AnnouncementThread[];
    active: AnnouncementThread | null;
  },
  hasChannels: boolean,
) {
  return (
    announcements.active ??
    (hasChannels ? null : (announcements.threads[0] ?? null))
  );
}
