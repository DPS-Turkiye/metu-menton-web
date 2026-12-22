"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { useDashboardNotifications } from "@/hooks/use-dashboard-notifications";
import { MOBILE_HOME } from "@/lib/mobile";
import {
  groupNotifications,
  mobileTargetFor,
} from "@/lib/mobile-notifications";
import type { DashboardNotification } from "@/types/landing";

export function useMobileNotifications() {
  const router = useRouter();
  const t = useTranslations("mobile");
  const notifications = useDashboardNotifications();

  const groups = useMemo(
    () => groupNotifications(notifications.notifications, t),
    [notifications.notifications, t],
  );

  const open = (notification: DashboardNotification) => {
    if (!notification.readAt) {
      void notifications.markRead(notification.id).catch(() => undefined);
    }
    router.push(mobileTargetFor(notification.category));
  };

  return {
    backHref: MOBILE_HOME,
    groups,
    hasUnread: notifications.unreadCount > 0,
    isError: Boolean(notifications.error),
    isLoading: notifications.isLoading,
    isMarkingAll: notifications.isMarkingAll,
    markAllFailed: notifications.markAllFailed,
    markAllRead: notifications.markAllRead,
    open,
  };
}
