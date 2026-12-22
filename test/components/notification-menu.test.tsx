import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NotificationMenu } from "@/components/common/notification-menu";
import { menuNotifications } from "@/lib/notification-list";
import type { DashboardNotification } from "@/types/landing";
import { InLocale } from "@test/test-utils";

const markRead = vi.fn().mockResolvedValue(undefined);
const deleteNotification = vi.fn().mockResolvedValue(undefined);
const markAllRead = vi.fn();
const useNotifications = vi.fn();

function feed(notifications: DashboardNotification[]) {
  return {
    deleteNotification,
    error: null,
    isLoading: false,
    isMarkingAll: false,
    markAllFailed: false,
    markAllRead,
    markRead,
    menuNotifications: menuNotifications(notifications),
    notifications,
    unreadCount: notifications.filter((item) => !item.readAt).length,
  };
}

function notification(
  index: number,
  readAt: string | null,
): DashboardNotification {
  return {
    id: `notification-${index}`,
    title: `Bildirim ${index}`,
    body: "Gövde",
    href: null,
    readAt,
    createdAt: `2026-12-${String(20 - index).padStart(2, "0")}T10:00:00Z`,
  };
}

vi.mock("@/hooks/use-dashboard-notifications", () => ({
  useDashboardNotifications: () => useNotifications(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  useNotifications.mockReturnValue(
    feed([
      {
        id: "notification-1",
        title: "Yeni mesaj",
        body: "Mentorunuz bir mesaj gönderdi.",
        href: "/mentor-request/status?request=1",
        readAt: null,
        createdAt: "2026-09-08T12:00:00Z",
      },
    ]),
  );
});

describe("NotificationMenu", () => {
  it("opens in place without navigating away", async () => {
    const user = userEvent.setup();
    render(<NotificationMenu />);

    await user.click(screen.getByRole("button", { name: "Bildirimler" }));

    expect(
      screen.getByRole("dialog", { name: "Bildirimler" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Yeni mesaj")).toBeInTheDocument();
  });

  it("reads in English, with the unread count and the date in that language", async () => {
    const user = userEvent.setup();
    render(
      <InLocale locale="en">
        <NotificationMenu />
      </InLocale>,
    );

    await user.click(screen.getByRole("button", { name: "Notifications" }));

    expect(screen.getByText("1 unread notification")).toBeInTheDocument();
    expect(screen.getByText(/Sep 8, 2026/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mark as read: Yeni mesaj" }),
    ).toBeInTheDocument();
  });

  it("links where the backend says, or where its frame says instead", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<NotificationMenu />);
    await user.click(screen.getByRole("button", { name: "Bildirimler" }));
    expect(screen.getByRole("link", { name: /Yeni mesaj/ })).toHaveAttribute(
      "href",
      "/mentor-request/status?request=1",
    );

    rerender(<NotificationMenu hrefFor={() => "/student/peer-mentoring"} />);
    expect(screen.getByRole("link", { name: /Yeni mesaj/ })).toHaveAttribute(
      "href",
      "/student/peer-mentoring",
    );
  });

  it("marks one notification read and can delete it", async () => {
    const user = userEvent.setup();
    render(<NotificationMenu />);
    await user.click(screen.getByRole("button", { name: "Bildirimler" }));

    await user.click(
      screen.getByRole("button", {
        name: "Okundu olarak işaretle: Yeni mesaj",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Bildirimi sil: Yeni mesaj" }),
    );

    expect(markRead).toHaveBeenCalledWith("notification-1");
    expect(deleteNotification).toHaveBeenCalledWith("notification-1");
  });

  it("shows an older unread notification above the newer read ones, and links to all of them", async () => {
    const read = "2026-12-18T09:00:00Z";
    useNotifications.mockReturnValue(
      feed([
        notification(1, read),
        notification(2, read),
        notification(3, read),
        notification(4, read),
        notification(5, read),
        notification(6, read),
        notification(7, null),
      ]),
    );
    const user = userEvent.setup();
    render(<NotificationMenu allHref="/student/notifications" />);
    await user.click(screen.getByRole("button", { name: "Bildirimler" }));

    const titles = screen
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual([
      "Bildirim 7",
      "Bildirim 1",
      "Bildirim 2",
      "Bildirim 3",
      "Bildirim 4",
    ]);
    expect(
      screen.getByRole("link", { name: "Tümünü gör (7)" }),
    ).toHaveAttribute("href", "/student/notifications");
  });

  it("marks every notification read from the header, only while one is unread", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<NotificationMenu />);
    await user.click(screen.getByRole("button", { name: "Bildirimler" }));

    await user.click(
      screen.getByRole("button", { name: "Tümünü okundu işaretle" }),
    );
    expect(markAllRead).toHaveBeenCalled();
    expect(
      screen.queryByRole("link", { name: /Tümünü gör/ }),
    ).not.toBeInTheDocument();

    useNotifications.mockReturnValue(
      feed([notification(1, "2026-12-18T09:00:00Z")]),
    );
    rerender(<NotificationMenu />);
    expect(
      screen.queryByRole("button", { name: "Tümünü okundu işaretle" }),
    ).not.toBeInTheDocument();
  });

  it("says out loud when marking all read failed", async () => {
    useNotifications.mockReturnValue({
      ...feed([notification(1, null)]),
      markAllFailed: true,
    });
    const user = userEvent.setup();
    render(<NotificationMenu />);
    await user.click(screen.getByRole("button", { name: "Bildirimler" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tümü okundu olarak işaretlenemedi. Tekrar dene.",
    );
  });
});
