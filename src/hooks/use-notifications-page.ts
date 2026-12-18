"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { useDashboardNotifications } from "@/hooks/use-dashboard-notifications";
import { NotificationFilter } from "@/interfaces/notification";
import { filterNotifications } from "@/lib/notification-list";

const FILTERS = [NotificationFilter.All, NotificationFilter.Unread] as const;

/** The full notifications page ("Tümünü gör"): every notification, or only the unread ones. */
export function useNotificationsPage() {
  const t = useTranslations("notificationsPage");
  const notifications = useDashboardNotifications();
  const [filter, setFilter] = useState(NotificationFilter.All);
  const counts: Record<NotificationFilter, number> = {
    [NotificationFilter.All]: notifications.notifications.length,
    [NotificationFilter.Unread]: notifications.unreadCount,
  };

  return {
    ...notifications,
    filter,
    setFilter,
    segments: FILTERS.map((id) => ({
      id,
      label: t(`filters.${id}`, { count: counts[id] }),
      active: id === filter,
    })),
    shown: filterNotifications(notifications.notifications, filter),
  };
}
