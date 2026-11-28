import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  IskurAskCard,
  IskurTeamCard,
  IskurTeamStatus,
} from "@/components/iskur/team-reveal";
import { useIskurTeamReveal } from "@/hooks/use-iskur-team-reveal";
import {
  IskurPlacementStatus,
  IskurTeamRole,
} from "@/interfaces/iskur-workspace";
import { ClientApiError } from "@/lib/client/api";
import { getIskurChannels } from "@/lib/client/iskur-channels";
import { getIskurTeamReveal } from "@/lib/client/iskur-onboarding";
import { channelHref, ISKUR_MESSAGES_HREF } from "@/lib/iskur-channels";
import { ISKUR_ONBOARDING_HREF } from "@/lib/iskur-onboarding";
import { ISKUR_TEAM_HREF } from "@/lib/iskur-tasks";
import {
  announcementsChannel,
  iskurChannel,
} from "@test/fixtures/iskur-channels";
import { reveal } from "@test/fixtures/iskur-onboarding";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/iskur-onboarding", () => ({
  getIskurTeamReveal: vi.fn(),
}));
vi.mock("@/lib/client/iskur-channels", () => ({
  getIskurChannels: vi.fn(),
}));
vi.mock("@/components/iskur/team-change-request", () => ({
  IskurTeamChangeRequest: () => <p>Ekip değişikliği kartı</p>,
}));

function placed() {
  const base = reveal();
  const placement = base.placement;
  if (!placement) throw new Error("fixture has no placement");
  return { base, placement };
}

function channelsReturn(channels = [announcementsChannel()]) {
  vi.mocked(getIskurChannels).mockResolvedValue({
    channels,
    totalUnread: channels.reduce((sum, c) => sum + c.unreadCount, 0),
  });
}

/** Says when the reveal query has answered, so "nothing rendered" is checked after the data, not before it. */
function Loaded() {
  const { isLoading } = useIskurTeamReveal();
  return isLoading ? null : <span>yüklendi</span>;
}

async function loaded() {
  expect(await screen.findByText("yüklendi")).toBeInTheDocument();
}

beforeEach(() => {
  vi.clearAllMocks();
  channelsReturn([announcementsChannel({ unreadCount: 3 }), iskurChannel()]);
});

describe("IskurTeamCard", () => {
  it("sums up the provisional team in Ekibim: status, people and the channels (Figma 6.1, 5.7)", async () => {
    vi.mocked(getIskurTeamReveal).mockResolvedValue(reveal());
    renderWithQueryClient(<IskurTeamCard />);

    const card = await screen.findByRole("region", { name: "Ekibim" });
    expect(card).toHaveAttribute("data-tour", "iskur-team");
    expect(
      within(card).getByRole("link", { name: "Ekip sayfası" }),
    ).toHaveAttribute("href", ISKUR_TEAM_HREF);
    expect(
      within(card).getByText("Geçici atama · Deneme 1/4. hafta"),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Kreatif ve Dijital Üretim birimi"),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Medya ve Kreatif Üretim", { selector: "p" }),
    ).toBeInTheDocument();
    expect(
      within(card).getByText(/^Lideriniz Zeynep Kaya\./),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Ekip günleri: Salı, Perşembe ortak"),
    ).toBeInTheDocument();
    expect(within(card).getByText("Ekibin · 4 kişi")).toBeInTheDocument();
    expect(within(card).getAllByText("Ekip lideri · 1 üye")).toHaveLength(2);
    expect(within(card).getByText("Mert Demir (sen)")).toBeInTheDocument();
    expect(within(card).getByText("Deniz Arslan")).toBeInTheDocument();

    // Handbook p.04: the channels open with the provisional placement, not only once it is final.
    const genel = await within(card).findByRole("link", {
      name: /Genel Duyurular/,
    });
    expect(genel).toHaveAttribute(
      "href",
      channelHref(announcementsChannel().id),
    );
    expect(
      within(card).getByRole("link", { name: /Medya ve Kreatif Üretim/ }),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: "Mesajlara git" }),
    ).toHaveAttribute("href", ISKUR_MESSAGES_HREF);
    expect(screen.getByText("Ekip değişikliği kartı")).toBeInTheDocument();
  });

  it("says the channels are open before the list arrives, and speaks to a leader with a final placement", async () => {
    channelsReturn([]);
    const { base, placement } = placed();
    vi.mocked(getIskurTeamReveal).mockResolvedValue({
      ...base,
      placement: {
        ...placement,
        status: IskurPlacementStatus.Final,
        trialWeek: null,
        myRole: IskurTeamRole.Leader,
        myLeader: null,
        commonDays: [],
      },
    });
    renderWithQueryClient(<IskurTeamCard />);

    expect(await screen.findByText("Kesin atama")).toBeInTheDocument();
    expect(screen.getByText("Ekibin ve rolün kesinleşti.")).toBeInTheDocument();
    expect(screen.queryByText(/Ekip günleri/)).toBeNull();
    expect(screen.getByText("Kanalların açıldı.")).toBeInTheDocument();
  });

  it("tells a member without a leader yet, and lists them apart from the led sub-groups", async () => {
    const { base, placement } = placed();
    vi.mocked(getIskurTeamReveal).mockResolvedValue({
      ...base,
      placement: {
        ...placement,
        trialWeek: null,
        myLeader: null,
        team: {
          ...placement.team,
          people: placement.team.people.map((person) =>
            person.me ? { ...person, leaderId: null } : person,
          ),
        },
      },
    });
    renderWithQueryClient(<IskurTeamCard />);

    expect(await screen.findByText("Geçici atama")).toBeInTheDocument();
    expect(
      screen.getByText(/^Liderin henüz belli değil\./),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Lideri henüz belli olmayanlar"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ekip lideri · 0 üye")).toBeInTheDocument();
  });

  it("stays away before a placement and from someone who is not an intern", async () => {
    vi.mocked(getIskurTeamReveal).mockResolvedValue(
      reveal({ placement: null }),
    );
    const first = renderWithQueryClient(
      <>
        <IskurTeamCard />
        <Loaded />
      </>,
    );
    await loaded();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    first.unmount();

    vi.mocked(getIskurTeamReveal).mockRejectedValue(
      new ClientApiError("yok", 404),
    );
    renderWithQueryClient(
      <>
        <IskurTeamCard />
        <Loaded />
      </>,
    );
    await loaded();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("IskurAskCard", () => {
  it("says who answers what, with the leader and the unit coordinator (Figma 5.7)", async () => {
    vi.mocked(getIskurTeamReveal).mockResolvedValue(reveal());
    renderWithQueryClient(<IskurAskCard />);

    const card = await screen.findByRole("region", { name: "Kime sorarım?" });
    expect(within(card).getAllByRole("listitem")).toHaveLength(5);
    expect(
      within(card).getByText("Günlük işin, görevlerin, saatlerin"),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Ekip liderin · Zeynep Kaya"),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Liderin talep açar · Zeynep Kaya"),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Birim koordinatörün · Selin Er"),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Doğrudan koordinatörün · Selin Er"),
    ).toBeInTheDocument();
    expect(
      within(card).getByText("Akran mentörlüğü koordinatörü"),
    ).toBeInTheDocument();
  });

  it("says when the leader and the coordinator will show, and stays away before a placement", async () => {
    const { base, placement } = placed();
    vi.mocked(getIskurTeamReveal).mockResolvedValue({
      ...base,
      placement: {
        ...placement,
        myLeader: null,
        unit: { ...placement.unit, coordinator: null },
      },
    });
    const first = renderWithQueryClient(<IskurAskCard />);
    expect(
      await screen.findAllByText("Liderin belli olunca burada görünür"),
    ).toHaveLength(2);
    expect(
      screen.getAllByText("Birim koordinatörü belli olunca burada görünür"),
    ).toHaveLength(2);
    first.unmount();

    vi.mocked(getIskurTeamReveal).mockResolvedValue(
      reveal({ placement: null }),
    );
    renderWithQueryClient(
      <>
        <IskurAskCard />
        <Loaded />
      </>,
    );
    await loaded();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("IskurTeamStatus", () => {
  it("waits for placement, reminds an intern who has not sent the form, and stays away from others", async () => {
    vi.mocked(getIskurTeamReveal).mockResolvedValue(
      reveal({ placement: null }),
    );
    const first = renderWithQueryClient(<IskurTeamStatus />);
    expect(
      await screen.findByText("Yerleştirme bekleniyor"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Formumu görüntüle" }),
    ).toHaveAttribute("href", ISKUR_ONBOARDING_HREF);
    first.unmount();

    vi.mocked(getIskurTeamReveal).mockResolvedValue(
      reveal({ placement: null, onboardingSubmitted: false }),
    );
    const second = renderWithQueryClient(<IskurTeamStatus />);
    expect(
      await screen.findByRole("link", { name: "Forma devam et" }),
    ).toHaveAttribute("href", ISKUR_ONBOARDING_HREF);
    second.unmount();

    vi.mocked(getIskurTeamReveal).mockRejectedValue(
      new ClientApiError("yok", 404),
    );
    renderWithQueryClient(
      <>
        <IskurTeamStatus />
        <Loaded />
      </>,
    );
    await loaded();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("gives way to Ekibim once the intern is placed", async () => {
    vi.mocked(getIskurTeamReveal).mockResolvedValue(reveal());
    renderWithQueryClient(
      <>
        <IskurTeamStatus />
        <Loaded />
      </>,
    );
    await loaded();
    expect(screen.queryByText(/Yerleştirme/)).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
