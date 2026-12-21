"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/client/notifications";
import { menuNotifications } from "@/lib/notification-list";

export type { DashboardNotification } from "@/types/landing";

export const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

export function useDashboardNotifications() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: getNotifications,
    staleTime: 30_000,
  });
  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (updated) => {
      queryClient.setQueryData(
        NOTIFICATIONS_QUERY_KEY,
        (current: typeof query.data) =>
          current?.map((notification) =>
            notification.id === updated.id ? updated : notification,
          ),
      );
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: (_, deletedId) => {
      queryClient.setQueryData(
        NOTIFICATIONS_QUERY_KEY,
        (current: typeof query.data) =>
          current?.filter((notification) => notification.id !== deletedId),
      );
    },
  });
  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  });
  const notifications = query.data ?? [];
  const unreadCount = notifications.filter(
    (notification) => !notification.readAt,
  ).length;

  return {
    deleteNotification: deleteMutation.mutateAsync,
    error: query.error,
    isLoading: query.isLoading,
    markRead: readMutation.mutateAsync,
    markAllRead: () => markAllMutation.mutate(),
    isMarkingAll: markAllMutation.isPending,
    /** The last "Tümünü okundu işaretle" failed; cleared by the next try, or once nothing is left to retry. */
    markAllFailed: markAllMutation.isError && unreadCount > 0,
    notifications,
    menuNotifications: menuNotifications(notifications),
    unreadCount,
  };
}
