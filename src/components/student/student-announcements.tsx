// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { Megaphone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import { PhotoAvatar } from "@/components/common/avatar";
import type { AnnouncementThread } from "@/interfaces/program-announcement";
import { announcementTime } from "@/lib/iskur-channels";
import { studentAnnouncementsHref } from "@/lib/program-announcements";
import { initials } from "@/lib/utils";

/** The "Duyurular" group at the top of the student's Mesajlar (like 8.2's DUYURU): one read-only thread per program. */
export function StudentAnnouncementGroup({
  threads,
  openProgramId,
  onSelect,
}: {
  threads: AnnouncementThread[];
  openProgramId: string | null;
  onSelect: (programId: string) => void;
}) {
  const t = useTranslations("studentAnnouncements");
  if (!threads.length) return null;
  return (
    <section aria-label={t("group")}>
      <h2 className="px-3 pb-1 pt-2.5 type-overline text-text-muted">
        {t("group")}
      </h2>
      <ul>
        {threads.map((thread) => {
          const selected = thread.programId === openProgramId;
          return (
            <li key={thread.programId}>
              <button
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={() => onSelect(thread.programId)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left type-label ${selected ? "bg-brand-odtu-bg" : "hover:bg-background-subtle"}`}
              >
                <Megaphone
                  aria-hidden
                  className="size-4 shrink-0 text-text-muted"
                />
                <span className="min-w-0 flex-1 truncate text-text-primary">
                  {t("threadName", { program: thread.programName })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One program's announcements, newest first, read-only: only the program's coordinators post here. */
export function StudentAnnouncementPane({
  thread,
}: {
  thread: AnnouncementThread;
}) {
  const t = useTranslations("studentAnnouncements");
  const locale = useLocale();
  return (
    <section
      aria-label={t("threadName", { program: thread.programName })}
      className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-border-subtle bg-background-surface"
    >
      <header className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-4">
        <div className="min-w-0">
          <h2 className="type-h4 text-text-primary">
            {t("threadName", { program: thread.programName })}
          </h2>
          <p className="type-caption text-text-muted">{t("subtitle")}</p>
        </div>
        <span className="shrink-0 rounded-full bg-status-neutral-bg px-3 py-1.5 type-label-sm text-status-neutral-text">
          {t("readOnly")}
        </span>
      </header>
      <div aria-live="polite" className="max-h-[60vh] flex-1 overflow-y-auto">
        {thread.announcements.length === 0 ? (
          <p className="px-6 py-5 type-body-sm text-text-muted">{t("empty")}</p>
        ) : (
          thread.announcements.map((announcement) => {
            const author = announcement.authorName ?? t("authorFallback");
            return (
              <article
                key={announcement.id}
                className="flex flex-col gap-2.5 border-b border-border-subtle px-6 py-5"
              >
                <div className="flex items-center gap-2">
                  <PhotoAvatar
                    initials={initials(author)}
                    decorative
                    colors="bg-background-selected text-text-accent"
                    className="size-8 type-label-sm"
                  />
                  <span className="type-label text-text-primary">{author}</span>
                  <span className="rounded-full bg-status-neutral-bg px-3 py-1.5 type-label-sm text-status-neutral-text">
                    {t("coordinatorTag")}
                  </span>
                  <time className="flex-1 text-right type-caption text-text-muted">
                    {announcementTime(
                      announcement.createdAt,
                      new Date(),
                      locale,
                    )}
                  </time>
                </div>
                <p className="whitespace-pre-wrap type-body-sm text-text-primary">
                  {announcement.body}
                </p>
              </article>
            );
          })
        )}
      </div>
      <p className="bg-background-subtle px-6 py-4 type-caption text-text-secondary">
        {t("locked")}
      </p>
    </section>
  );
}

/** The header panel's rows for the program Duyurular threads, above the İŞKUR channels. */
export function StudentAnnouncementMenuRows({
  threads,
  onNavigate,
}: {
  threads: AnnouncementThread[];
  onNavigate: () => void;
}) {
  const t = useTranslations("studentAnnouncements");
  return threads.map((thread) => (
    <li key={thread.programId} className="border-t border-border-subtle">
      <Link
        href={studentAnnouncementsHref(thread.programId)}
        onClick={onNavigate}
        className="flex items-center gap-3 px-4 py-3 hover:bg-background-subtle"
      >
        <Megaphone aria-hidden className="size-4 shrink-0 text-text-muted" />
        <span className="min-w-0 flex-1">
          <span className="block truncate type-label text-text-primary">
            {t("threadName", { program: thread.programName })}
          </span>
          <span className="block truncate type-caption text-text-muted">
            {thread.latest?.body ?? t("empty")}
          </span>
        </span>
      </Link>
    </li>
  ));
}
