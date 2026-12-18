import { describe, expect, it } from "vitest";

import { NotificationFilter } from "@/interfaces/notification";
import {
  filterNotifications,
  menuNotifications,
} from "@/lib/notification-list";
import type { DashboardNotification } from "@/types/landing";

function notification(id: string, read: boolean): DashboardNotification {
  return {
    id,
    title: id,
    body: "",
    href: null,
    readAt: read ? "2026-12-18T09:00:00Z" : null,
    createdAt: "2026-12-18T08:00:00Z",
  };
}

const ids = (list: readonly DashboardNotification[]) =>
  list.map((item) => item.id);

describe("menuNotifications", () => {
  it("puts unread ones first, keeps each group's order, and cuts to the menu size", () => {
    const list = [
      notification("r1", true),
      notification("u1", false),
      notification("r2", true),
      notification("r3", true),
      notification("u2", false),
    ];

    expect(ids(menuNotifications(list, 3))).toEqual(["u1", "u2", "r1"]);
  });

  it("never cuts an unread notification", () => {
    const list = ["a", "b", "c", "d"].map((id) => notification(id, false));

    expect(ids(menuNotifications(list, 2))).toEqual(["a", "b", "c", "d"]);
  });
});

describe("filterNotifications", () => {
  const list = [notification("r", true), notification("u", false)];

  it("keeps everything or only the unread ones", () => {
    expect(ids(filterNotifications(list, NotificationFilter.All))).toEqual([
      "r",
      "u",
    ]);
    expect(ids(filterNotifications(list, NotificationFilter.Unread))).toEqual([
      "u",
    ]);
  });
});
