import {
  NOTIFICATION_MENU_SIZE,
  NotificationFilter,
} from "@/interfaces/notification";
import type { DashboardNotification } from "@/types/landing";

/**
 * The header menu's short list: unread first, each group newest first as the backend sends it. An older unread
 * notification would otherwise sit below the fold while the bell says there is one.
 */
export function menuNotifications(
  notifications: readonly DashboardNotification[],
  size = NOTIFICATION_MENU_SIZE,
) {
  const unread = notifications.filter((notification) => !notification.readAt);
  const read = notifications.filter((notification) => notification.readAt);
  return [...unread, ...read].slice(0, Math.max(size, unread.length));
}

export function filterNotifications(
  notifications: readonly DashboardNotification[],
  filter: NotificationFilter,
) {
  switch (filter) {
    case NotificationFilter.All:
      return notifications;
    case NotificationFilter.Unread:
      return notifications.filter((notification) => !notification.readAt);
  }
}
