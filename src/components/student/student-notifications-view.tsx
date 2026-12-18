"use client";

import { NotificationsPageView } from "@/components/common/notifications-page-view";
import { studentNotificationHref } from "@/lib/student-notification-href";

/** The notifications page in the student's workspace, where a notification's link opens the student's own screen. */
export function StudentNotificationsView() {
  return <NotificationsPageView hrefFor={studentNotificationHref} />;
}
