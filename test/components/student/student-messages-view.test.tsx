import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StudentMessagesView } from "@/components/student/student-messages-view";
import {
  getIskurChannelPreferences,
  getIskurChannels,
  getIskurMessages,
  markIskurChannelRead,
} from "@/lib/client/iskur-channels";
import { getMyAnnouncements } from "@/lib/client/program-announcements";
import { iskurChannel, iskurMessage } from "@test/fixtures/iskur-channels";
import { programAnnouncement } from "@test/fixtures/program-announcements";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/hooks/use-iskur-channel-push", () => ({
  useIskurChannelPush: () => ({ live: false }),
}));
vi.mock("@/lib/client/iskur-channels", () => ({
  acknowledgeIskurMessage: vi.fn(),
  getIskurChannelPreferences: vi.fn(),
  getIskurChannels: vi.fn(),
  getIskurMessageReceipts: vi.fn(),
  getIskurMessages: vi.fn(),
  markIskurChannelRead: vi.fn(),
  postIskurMessage: vi.fn(),
  updateIskurChannelPreferences: vi.fn(),
}));
vi.mock("@/lib/client/program-announcements", () => ({
  getMyAnnouncements: vi.fn(),
  getProgramAnnouncements: vi.fn(),
  postProgramAnnouncement: vi.fn(),
}));

const fall = programAnnouncement({
  id: "fall-1",
  programId: "fall",
  programName: "2026 Güz",
  body: "Final haftası randevuları açıldı",
});
const summer = programAnnouncement({
  id: "summer-1",
  programId: "summer",
  programName: "2026 Yaz",
  body: "Yaz okulu kayıtları başladı",
});
const team = iskurChannel();

describe("StudentMessagesView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [],
      totalUnread: 0,
    });
    vi.mocked(getMyAnnouncements).mockResolvedValue([fall, summer]);
    vi.mocked(getIskurMessages).mockResolvedValue({
      channel: team,
      messages: [iskurMessage({ body: "Ekipten merhaba" })],
      hasMore: false,
    });
    vi.mocked(getIskurChannelPreferences).mockResolvedValue({
      programId: team.programId,
      mutedKinds: [],
    });
    vi.mocked(markIskurChannelRead).mockResolvedValue(null);
  });

  it("shows a student without channels their program's announcements, read-only", async () => {
    renderWithQueryClient(
      <StudentMessagesView linkedChannelId={null} linkedProgramId={null} />,
    );

    const pane = await screen.findByRole("region", {
      name: "2026 Güz — Duyuru",
    });
    expect(
      within(pane).getByText("Final haftası randevuları açıldı"),
    ).toBeInTheDocument();
    expect(within(pane).getByText("Salt okunur")).toBeInTheDocument();
    expect(within(pane).getByText("Koordinatör")).toBeInTheDocument();
    expect(within(pane).queryByRole("textbox")).not.toBeInTheDocument();
    const group = screen.getByRole("region", { name: "Program duyuruları" });
    expect(
      within(group).getByRole("button", { name: "2026 Güz — Duyuru" }),
    ).toHaveAttribute("aria-current", "true");
    expect(
      screen.queryByText(
        "Kanalların, koordinatör seni bir ekibe yerleştirdiğinde açılır.",
      ),
    ).not.toBeInTheDocument();
    // The channel notification toggles mean nothing without channels.
    expect(screen.queryByText("Bildirimler")).not.toBeInTheDocument();
  });

  it("opens the program a notification links to", async () => {
    renderWithQueryClient(
      <StudentMessagesView linkedChannelId={null} linkedProgramId="summer" />,
    );

    expect(
      await screen.findByRole("region", { name: "2026 Yaz — Duyuru" }),
    ).toHaveTextContent("Yaz okulu kayıtları başladı");
  });

  it("switches between a Duyurular thread and an İŞKUR channel", async () => {
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [team],
      totalUnread: 0,
    });
    const user = userEvent.setup();
    renderWithQueryClient(
      <StudentMessagesView linkedChannelId={null} linkedProgramId={null} />,
    );

    // With channels, the first channel opens, as before.
    expect(await screen.findByText("Ekipten merhaba")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "2026 Güz — Duyuru" }));
    expect(
      screen.getByRole("region", { name: "2026 Güz — Duyuru" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: new RegExp(team.name) }),
    ).not.toHaveAttribute("aria-current");

    await user.click(
      screen.getByRole("button", { name: new RegExp(team.name) }),
    );
    expect(
      screen.queryByRole("region", { name: "2026 Güz — Duyuru" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Ekipten merhaba")).toBeInTheDocument();
  });

  it("neither loads nor marks read the channel behind an open announcement, and a channel link brings it back", async () => {
    vi.mocked(getIskurChannels).mockResolvedValue({
      channels: [iskurChannel({ unreadCount: 2 })],
      totalUnread: 2,
    });
    const { rerender } = renderWithQueryClient(
      <StudentMessagesView linkedChannelId={null} linkedProgramId="fall" />,
    );

    expect(
      await screen.findByRole("region", { name: "2026 Güz — Duyuru" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(getIskurChannels).toHaveBeenCalled());
    expect(getIskurMessages).not.toHaveBeenCalled();
    expect(markIskurChannelRead).not.toHaveBeenCalled();

    rerender(
      <StudentMessagesView linkedChannelId={team.id} linkedProgramId={null} />,
    );
    expect(await screen.findByText("Ekipten merhaba")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "2026 Güz — Duyuru" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(markIskurChannelRead).toHaveBeenCalledWith(team.id),
    );
  });

  it("says nothing about channels while the announcements still load", async () => {
    vi.mocked(getMyAnnouncements).mockReturnValue(new Promise(() => {}));
    renderWithQueryClient(
      <StudentMessagesView linkedChannelId={null} linkedProgramId={null} />,
    );

    await waitFor(() => expect(getIskurChannels).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Yükleniyor…")).toBeNull());
    expect(
      screen.queryByText(
        "Kanalların, koordinatör seni bir ekibe yerleştirdiğinde açılır.",
      ),
    ).not.toBeInTheDocument();
  });

  it("still says when the channels open to a student with neither", async () => {
    vi.mocked(getMyAnnouncements).mockResolvedValue([]);
    renderWithQueryClient(
      <StudentMessagesView linkedChannelId={null} linkedProgramId={null} />,
    );

    expect(
      await screen.findByText(
        "Kanalların, koordinatör seni bir ekibe yerleştirdiğinde açılır.",
      ),
    ).toBeInTheDocument();
  });
});
