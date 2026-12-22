// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import {
  NotificationHeading,
  NotificationItem,
} from "@/components/common/notification-item";
import { Button, ButtonVariant } from "@/components/ia/button";
import { PageHeader } from "@/components/ia/page-header";
import { SegmentedControl } from "@/components/ia/segmented-tabs";
import { useNotificationsPage } from "@/hooks/use-notifications-page";
import { NotificationFilter } from "@/interfaces/notification";

type Page = ReturnType<typeof useNotificationsPage>;

function NotificationList({
  page,
  hrefFor,
}: {
  page: Page;
  hrefFor: (href: string) => string;
}) {
  const t = useTranslations("notificationMenu");
  const tPage = useTranslations("notificationsPage");
  if (page.isLoading) {
    return (
      <p role="status" className="p-8 text-center text-sm text-[#858c96]">
        {t("loading")}
      </p>
    );
  }
  if (page.error) {
    return (
      <p role="alert" className="p-8 text-center text-sm text-[#b42318]">
        {t("failed")}
      </p>
    );
  }
  if (page.shown.length === 0) {
    return (
      <p className="p-8 text-center text-sm text-[#858c96]">
        {page.filter === NotificationFilter.Unread
          ? tPage("emptyUnread")
          : t("empty")}
      </p>
    );
  }
  return page.shown.map((notification) => (
    <NotificationItem
      key={notification.id}
      notification={notification}
      hrefFor={hrefFor}
      markRead={page.markRead}
      deleteNotification={page.deleteNotification}
      heading={NotificationHeading.H2}
    />
  ));
}

/** Every notification of the signed-in person, the page behind the header menu's "Tümünü gör". */
export function NotificationsPageView({
  hrefFor = (href) => href,
}: {
  hrefFor?: ((href: string) => string) | undefined;
}) {
  const t = useTranslations("notificationsPage");
  const tMenu = useTranslations("notificationMenu");
  const page = useNotificationsPage();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={t("title")}
        actions={
          page.unreadCount > 0 ? (
            <Button
              variant={ButtonVariant.Secondary}
              onClick={page.markAllRead}
              disabled={page.isMarkingAll}
            >
              {tMenu("markAllRead")}
            </Button>
          ) : null
        }
      >
        <p className="type-body text-text-secondary">
          {t("subtitle", { count: page.unreadCount })}
        </p>
      </PageHeader>
      {page.markAllFailed ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {tMenu("markAllFailed")}
        </p>
      ) : null}
      <SegmentedControl
        label={t("filterLabel")}
        segments={page.segments}
        onSelect={page.setFilter}
      />
      <div className="overflow-hidden rounded-card border border-border-default bg-background-surface">
        <NotificationList page={page} hrefFor={hrefFor} />
      </div>
    </div>
  );
}
