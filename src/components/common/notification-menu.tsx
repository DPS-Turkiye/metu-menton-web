"use client";

import { Bell, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { NotificationItem } from "@/components/common/notification-item";
import { useDashboardNotifications } from "@/hooks/use-dashboard-notifications";

export function NotificationMenu({
  showBadge = true,
  minimal = false,
  appearance = "default",
  hrefFor = (href) => href,
  allHref,
}: {
  showBadge?: boolean;
  minimal?: boolean;
  appearance?: "default" | "admin";
  /** Where a notification's link leads in the frame the menu is in. */
  hrefFor?: ((href: string) => string) | undefined;
  /** The frame's full notifications page, linked as "Tümünü gör". */
  allHref?: string | undefined;
}) {
  const t = useTranslations("notificationMenu");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const {
    deleteNotification,
    error,
    isLoading,
    isMarkingAll,
    markAllFailed,
    markAllRead,
    markRead,
    menuNotifications: shown,
    notifications,
    unreadCount,
  } = useDashboardNotifications();

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={t("label")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
        className={`relative grid place-items-center rounded-lg text-[#676e78] hover:bg-[#fff7f2] hover:text-[#e86f22] ${
          appearance === "admin"
            ? "size-9"
            : minimal
              ? "size-9"
              : "size-10 rounded-full border border-[#e4e7ea]"
        }`}
      >
        {appearance === "admin" ? (
          <Image alt="" src="/admin/nav-bell.svg" width={36} height={36} />
        ) : minimal ? (
          <span
            aria-hidden
            className={`size-1.5 rounded-full ${unreadCount > 0 ? "bg-[#e86f22]" : "bg-[#858c96]"}`}
          />
        ) : (
          <Bell className="size-[18px]" strokeWidth={1.8} aria-hidden />
        )}
        {appearance === "admin" && unreadCount > 0 ? (
          <span className="absolute top-2 right-1 size-2 rounded-full bg-[#ff6a3d]" />
        ) : null}
        {appearance !== "admin" && !minimal && showBadge && unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full border-2 border-white bg-[#e86f22] px-0.5 text-[9px] font-bold leading-3 text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>
      {open ? (
        <section
          role="dialog"
          aria-label={t("label")}
          className="fixed inset-x-3 top-20 z-50 overflow-hidden rounded-2xl border border-[#e4e7ea] bg-white shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[380px]"
        >
          <header className="flex items-center justify-between border-b border-[#eef0f2] px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-[#22262b]">
                {t("title")}
              </h2>
              <p className="text-xs text-[#858c96]">
                {t("unread", { count: unreadCount })}
              </p>
            </div>
            <span className="flex items-center gap-1">
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={isMarkingAll}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#e86f22] hover:bg-[#fff7f2] disabled:opacity-60"
                >
                  {t("markAllRead")}
                </button>
              ) : null}
              <button
                type="button"
                aria-label={t("close")}
                onClick={() => setOpen(false)}
                className="grid size-8 place-items-center rounded-full text-[#676e78] hover:bg-[#f5f6f7]"
              >
                <X className="size-4" />
              </button>
            </span>
          </header>
          {markAllFailed ? (
            <p
              role="alert"
              className="border-b border-[#eef0f2] px-4 py-2 text-xs text-[#b42318]"
            >
              {t("markAllFailed")}
            </p>
          ) : null}
          <div className="max-h-[min(65vh,480px)] overflow-y-auto">
            {isLoading ? (
              <p
                role="status"
                className="px-4 py-8 text-center text-sm text-[#858c96]"
              >
                {t("loading")}
              </p>
            ) : error ? (
              <p
                role="alert"
                className="px-4 py-8 text-center text-sm text-[#b42318]"
              >
                {t("failed")}
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[#858c96]">
                {t("empty")}
              </p>
            ) : (
              shown.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  hrefFor={hrefFor}
                  markRead={markRead}
                  deleteNotification={deleteNotification}
                  onNavigate={() => setOpen(false)}
                />
              ))
            )}
          </div>
          {allHref ? (
            <footer className="border-t border-[#eef0f2] px-4 py-3 text-center">
              <Link
                href={allHref}
                onClick={() => setOpen(false)}
                className="text-sm font-semibold text-[#e86f22] hover:underline"
              >
                {t("seeAll", { count: notifications.length })}
              </Link>
            </footer>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
