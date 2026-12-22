"use client";

import { Check, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import type { DashboardNotification } from "@/types/landing";

function notificationTime(locale: string, value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export enum NotificationHeading {
  /** Directly under the page's h1. */
  H2 = "h2",
  /** Under a section's h2, such as the header menu's "Bildirimler". */
  H3 = "h3",
}

function NotificationText({
  notification,
  heading: Heading,
}: {
  notification: DashboardNotification;
  heading: NotificationHeading;
}) {
  return (
    <>
      <Heading className="text-sm font-semibold text-[#22262b]">
        {notification.title}
      </Heading>
      <p className="mt-1 text-xs leading-5 text-[#676e78]">
        {notification.body}
      </p>
    </>
  );
}

/** One notification as the header menu and the notifications page show it: text, time, read and delete. */
export function NotificationItem({
  notification,
  hrefFor,
  markRead,
  deleteNotification,
  onNavigate,
  heading = NotificationHeading.H3,
}: {
  notification: DashboardNotification;
  hrefFor: (href: string) => string;
  markRead: (id: string) => Promise<unknown>;
  deleteNotification: (id: string) => Promise<unknown>;
  /** Called after the link is followed, e.g. to close the menu. */
  onNavigate?: (() => void) | undefined;
  /** The title's level under the surrounding headings. */
  heading?: NotificationHeading;
}) {
  const t = useTranslations("notificationMenu");
  const locale = useLocale();
  const unread = !notification.readAt;

  return (
    <article
      className={`border-b border-[#eef0f2] p-4 last:border-0 ${unread ? "bg-[#fff9f5]" : "bg-white"}`}
    >
      <div className="flex gap-3">
        <span
          aria-hidden
          className={`mt-1 size-2 shrink-0 rounded-full ${unread ? "bg-[#e86f22]" : "bg-[#d8dce1]"}`}
        />
        {/* The dot tells it by colour only, so a screen reader hears it in words. */}
        {unread ? <span className="sr-only">{t("unreadItem")}</span> : null}
        <div className="min-w-0 flex-1">
          {notification.href ? (
            <Link
              href={hrefFor(notification.href)}
              onClick={() => {
                if (unread) void markRead(notification.id);
                onNavigate?.();
              }}
              className="block"
            >
              <NotificationText notification={notification} heading={heading} />
            </Link>
          ) : (
            <NotificationText notification={notification} heading={heading} />
          )}
          <div className="mt-2 flex items-center justify-between gap-2">
            <time className="text-[11px] text-[#858c96]">
              {notificationTime(locale, notification.createdAt)}
            </time>
            <span className="flex gap-1">
              {unread ? (
                <button
                  type="button"
                  aria-label={t("markRead", { title: notification.title })}
                  onClick={() => void markRead(notification.id)}
                  className="grid size-7 place-items-center rounded-full text-[#676e78] hover:bg-white hover:text-[#23824b]"
                >
                  <Check className="size-3.5" />
                </button>
              ) : null}
              <button
                type="button"
                aria-label={t("delete", { title: notification.title })}
                onClick={() => void deleteNotification(notification.id)}
                className="grid size-7 place-items-center rounded-full text-[#676e78] hover:bg-white hover:text-[#b42318]"
              >
                <Trash2 className="size-3.5" />
              </button>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
