import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NotificationsPageView } from "@/components/common/notifications-page-view";
import { menuNotifications } from "@/lib/notification-list";
import type { DashboardNotification } from "@/types/landing";

const markRead = vi.fn().mockResolvedValue(undefined);
const deleteNotification = vi.fn().mockResolvedValue(undefined);
const markAllRead = vi.fn();
const useNotifications = vi.fn();

vi.mock("@/hooks/use-dashboard-notifications", () => ({
  useDashboardNotifications: () => useNotifications(),
}));

function notification(
  id: string,
  readAt: string | null,
): DashboardNotification {
  return {
    id,
    title: `Bildirim ${id}`,
    body: "Gövde",
    href: `/meetings/${id}`,
    readAt,
    createdAt: "2026-12-12T10:00:00Z",
  };
}

function feed(
  notifications: DashboardNotification[],
  state: {
    isLoading?: boolean;
    error?: Error | null;
    markAllFailed?: boolean;
  } = {},
) {
  return {
    deleteNotification,
    error: state.error ?? null,
    isLoading: state.isLoading ?? false,
    isMarkingAll: false,
    markAllFailed: state.markAllFailed ?? false,
    markAllRead,
    markRead,
    menuNotifications: menuNotifications(notifications),
    notifications,
    unreadCount: notifications.filter((item) => !item.readAt).length,
  };
}

const READ = "2026-12-12T11:00:00Z";

beforeEach(() => {
  vi.clearAllMocks();
  useNotifications.mockReturnValue(
    feed([
      notification("1", READ),
      notification("2", READ),
      notification("3", null),
    ]),
  );
});

function titles() {
  return screen
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

describe("NotificationsPageView", () => {
  it("lists every notification, then only the unread ones", async () => {
    const user = userEvent.setup();
    render(<NotificationsPageView />);

    expect(screen.getByText("1 okunmamış bildirim")).toBeInTheDocument();
    expect(titles()).toEqual(["Bildirim 1", "Bildirim 2", "Bildirim 3"]);

    await user.click(screen.getByRole("button", { name: "Okunmamış · 1" }));

    expect(titles()).toEqual(["Bildirim 3"]);
    expect(
      screen.getByRole("button", { name: "Okunmamış · 1" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("marks all read, and links each notification through the frame", async () => {
    const user = userEvent.setup();
    render(<NotificationsPageView hrefFor={(href) => `/student${href}`} />);

    await user.click(
      screen.getByRole("button", { name: "Tümünü okundu işaretle" }),
    );

    expect(markAllRead).toHaveBeenCalled();
    expect(screen.getByRole("link", { name: /Bildirim 3/ })).toHaveAttribute(
      "href",
      "/student/meetings/3",
    );
  });

  it("says when nothing is unread", async () => {
    useNotifications.mockReturnValue(feed([notification("1", READ)]));
    const user = userEvent.setup();
    render(<NotificationsPageView />);

    expect(
      screen.queryByRole("button", { name: "Tümünü okundu işaretle" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Hepsini okudun.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Okunmamış · 0" }));

    expect(screen.getByText("Okunmamış bildirimin yok.")).toBeInTheDocument();
  });

  it("shows loading, failure and an empty feed", () => {
    useNotifications.mockReturnValue(feed([], { isLoading: true }));
    const { rerender } = render(<NotificationsPageView />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Bildirimler yükleniyor…",
    );

    useNotifications.mockReturnValue(feed([], { error: new Error("down") }));
    rerender(<NotificationsPageView />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Bildirimler yüklenemedi.",
    );

    useNotifications.mockReturnValue(feed([]));
    rerender(<NotificationsPageView />);
    expect(screen.getByText("Henüz bildiriminiz yok.")).toBeInTheDocument();
  });

  it("says out loud when marking all read failed", () => {
    useNotifications.mockReturnValue(
      feed([notification("1", null)], { markAllFailed: true }),
    );
    render(<NotificationsPageView />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tümü okundu olarak işaretlenemedi. Tekrar dene.",
    );
  });

  it("names an unread notification in words, not only by its dot", () => {
    render(<NotificationsPageView />);

    expect(screen.getAllByText("Okunmadı")).toHaveLength(1);
  });
});
