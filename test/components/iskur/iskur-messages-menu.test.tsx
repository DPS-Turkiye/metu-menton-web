import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  IskurChannelsCard,
  IskurChannelsOpenedAlert,
} from "@/components/iskur/iskur-channels-card";
import { IskurMessagesMenu } from "@/components/iskur/iskur-messages-menu";
import { IskurChannelKind } from "@/interfaces/iskur-channels";
import { getIskurChannels } from "@/lib/client/iskur-channels";
import { getMyAnnouncements } from "@/lib/client/program-announcements";
import {
  announcementsChannel,
  CHANNEL_ID,
  iskurChannel,
} from "@test/fixtures/iskur-channels";
import { programAnnouncement } from "@test/fixtures/program-announcements";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-channels", () => ({ getIskurChannels: vi.fn() }));
vi.mock("@/lib/client/program-announcements", () => ({
  getMyAnnouncements: vi.fn(),
}));

describe("İŞKUR Mesajlar panel and home card", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [
        announcementsChannel({ unopened: true, unreadCount: 1 }),
        iskurChannel({ unreadCount: 3 }),
      ],
      totalUnread: 4,
    });
    vi.mocked(getMyAnnouncements).mockResolvedValue([]);
  });

  it("shows a student without İŞKUR channels their program's Duyurular", async () => {
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [],
      totalUnread: 0,
    });
    vi.mocked(getMyAnnouncements).mockResolvedValue([
      programAnnouncement({
        programId: "fall",
        programName: "2026 Güz",
        body: "Final haftası randevuları açıldı",
      }),
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(<IskurMessagesMenu />);

    await user.click(await screen.findByRole("button", { name: "Mesajlar" }));
    expect(
      screen.getByRole("link", { name: /2026 Güz — Duyuru/ }),
    ).toHaveAttribute("href", "/student/messages?announcements=fall");
    expect(screen.getByRole("region", { name: "Mesajlar" })).toHaveTextContent(
      "Final haftası randevuları açıldı",
    );
  });

  it("opens the panel from the header, marks new channels and links to them", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<IskurMessagesMenu />);

    await user.click(
      await screen.findByRole("button", { name: "Mesajlar, 4 okunmamış" }),
    );
    expect(screen.getByRole("link", { name: /Genel Duyurular/ })).toHaveFocus();
    expect(
      screen.getByRole("link", { name: /Genel Duyurular/ }),
    ).toHaveTextContent("Yeni");
    expect(
      screen.getByRole("link", { name: /Medya ve Kreatif Üretim/ }),
    ).toHaveAttribute("href", `/student/messages?channel=${CHANNEL_ID}`);
    expect(
      screen.getByRole("link", { name: "Tüm mesajları aç →" }),
    ).toHaveAttribute("href", "/student/messages");
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("region", { name: "Mesajlar" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mesajlar, 4 okunmamış" }),
    ).toHaveFocus();
  });

  it("marks a never-opened one-to-one chat as new only once it has an unread message", async () => {
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [
        iskurChannel({
          id: "empty-chat",
          kind: IskurChannelKind.LeaderDirect,
          name: "Zeynep Kaya",
          unopened: true,
        }),
        iskurChannel({
          id: "written-chat",
          kind: IskurChannelKind.LeaderDirect,
          name: "Can Tekin",
          unopened: true,
          unreadCount: 1,
        }),
      ],
      totalUnread: 1,
    });
    const user = userEvent.setup();
    renderWithQueryClient(<IskurMessagesMenu />);

    await user.click(
      await screen.findByRole("button", { name: "Mesajlar, 1 okunmamış" }),
    );
    expect(
      screen.getByRole("link", { name: /Zeynep Kaya/ }),
    ).not.toHaveTextContent("Yeni");
    expect(screen.getByRole("link", { name: /Can Tekin/ })).toHaveTextContent(
      "Yeni",
    );
  });

  it("shows nothing to a student without İŞKUR channels", async () => {
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [],
      totalUnread: 0,
    });
    renderWithQueryClient(
      <>
        <IskurMessagesMenu />
        <IskurChannelsCard />
        <IskurChannelsOpenedAlert />
      </>,
    );
    await vi.waitFor(() => expect(getIskurChannels).toHaveBeenCalled());
    expect(
      screen.queryByRole("button", { name: /Mesajlar/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Ekibim" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Kanalların açıldı/)).not.toBeInTheDocument();
  });

  it("lists the channels on the home card and announces a newly finalized team", async () => {
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [
        announcementsChannel(),
        iskurChannel({ unopened: true, unreadCount: 2 }),
      ],
      totalUnread: 2,
    });
    renderWithQueryClient(
      <>
        <IskurChannelsOpenedAlert />
        <IskurChannelsCard />
      </>,
    );
    expect(
      await screen.findByText("Kanalların açıldı: Medya ve Kreatif Üretim"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2 kanal otomatik oluşturuldu/),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ekibim" })).toBeInTheDocument();
    expect(screen.getByText("2 okunmamış mesaj")).toBeInTheDocument();
  });
});
