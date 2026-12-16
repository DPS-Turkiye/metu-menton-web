import { describe, expect, it } from "vitest";

import {
  BottleneckSeverity,
  type AdminBottleneck,
  type AdminMentorMembership,
  type AdminOverview,
  type AdminRequest,
} from "@/interfaces/admin-overview";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { ProgramMentorStatus, ProgramStatus } from "@/interfaces/program";
import {
  groupBottlenecks,
  HOME_PROGRAM_SCOPES,
  initialOpenIntervention,
  interventionRows,
  peerAlertDetail,
  peerProgramOf,
  peerWaiting,
  phaseLabel,
  programHealth,
  programsInScope,
  waitingProgramCount,
  type Intervention,
} from "@/lib/admin-home";
import {
  HomeInterventionKind,
  HomeProgramScope,
  InterventionTone,
} from "@/types/admin-home";
import {
  adminMentorship,
  adminProgram,
  adminStartup,
} from "@test/fixtures/admin-programs";
import { translatorIn } from "@test/translators";

const t = translatorIn("tr", "adminHome");

/** Wednesday 11 November 2026, 10:00 local time. */
const NOW = new Date(2026, 10, 11, 10);

const lumen = adminStartup({ id: "org-1", name: "Lumen" });
const nova = adminStartup({ id: "org-2", name: "Nova" });

function bottleneck(overrides: Partial<AdminBottleneck> = {}): AdminBottleneck {
  return {
    id: "b-1",
    title: "Fiyatlama",
    severity: BottleneckSeverity.High,
    status: "OPEN",
    organizationId: "org-1",
    organizationName: "Lumen",
    createdAt: "2026-11-01T09:00:00Z",
    ...overrides,
  };
}

function request(organizationId: string): AdminRequest {
  return {
    id: `r-${organizationId}`,
    organizationId,
    organizationName: "Lumen",
    mentorId: null,
    mentorName: null,
    supportArea: null,
    status: MentorshipRequestStatus.Pending,
    createdAt: "2026-11-01T09:00:00Z",
  };
}

function pendingMentor(fullName: string): AdminMentorMembership {
  return {
    mentorId: fullName,
    fullName,
    email: `${fullName}@menton.test`,
    status: ProgramMentorStatus.Pending,
  };
}

function overview(overrides: Partial<AdminOverview> = {}): AdminOverview {
  return {
    programs: [],
    users: [],
    mentorships: [],
    requests: [],
    bottlenecks: [],
    meetingsLast8Weeks: 0,
    ...overrides,
  };
}

function row(overrides: Partial<Intervention>): Intervention {
  return {
    id: "row",
    kind: HomeInterventionKind.Pair,
    title: "",
    owner: "",
    tone: InterventionTone.Red,
    label: "",
    action: "",
    href: "",
    ...overrides,
  };
}

describe("program scope", () => {
  const live = adminProgram({ id: "live" });
  const done = adminProgram({ id: "done", status: ProgramStatus.Completed });
  const draft = adminProgram({ id: "draft", status: ProgramStatus.Draft });
  const programs = [live, done, draft];

  it("keeps active, completed or all programs", () => {
    expect(programsInScope(programs, HomeProgramScope.Active)).toEqual([live]);
    expect(programsInScope(programs, HomeProgramScope.Completed)).toEqual([
      done,
    ]);
    expect(programsInScope(programs, HomeProgramScope.All)).toEqual(programs);
    expect(HOME_PROGRAM_SCOPES).toEqual([
      HomeProgramScope.All,
      HomeProgramScope.Active,
      HomeProgramScope.Completed,
    ]);
  });
});

describe("alerts and the open row", () => {
  it("counts the programs the waiting teams are in", () => {
    expect(
      waitingProgramCount([
        lumen,
        nova,
        adminStartup({ id: "org-3", programName: "Akran 2026" }),
      ]),
    ).toBe(2);
    expect(waitingProgramCount([])).toBe(0);
  });

  it("opens the first bottleneck row, or none", () => {
    expect(
      initialOpenIntervention([
        row({ id: "pair" }),
        row({ id: "b-1", kind: HomeInterventionKind.Bottleneck }),
        row({ id: "b-2", kind: HomeInterventionKind.Bottleneck }),
      ]),
    ).toBe("b-1");
    expect(initialOpenIntervention([row({ id: "pair" })])).toBeNull();
  });
});

describe("groupBottlenecks", () => {
  it("groups titles that match after trimming, in Turkish case rules", () => {
    const first = bottleneck({ id: "1", title: "Işık" });
    const second = bottleneck({ id: "2", title: " IŞIK " });
    const other = bottleneck({ id: "3", title: "İhracat" });
    expect(groupBottlenecks([first, other, second])).toEqual([
      [first, second],
      [other],
    ]);
  });
});

describe("interventionRows", () => {
  const stars = adminProgram({
    id: "program-1",
    name: "ODTÜ Stars",
    coordinatorId: "coord-1",
    coordinatorName: "Deniz Acar",
    acceptedMentorCount: 2,
    pendingMentorCount: 1,
    startups: [lumen],
  });
  const peer = adminProgram({
    id: "program-2",
    name: "Akran",
    acceptedMentorCount: 3,
    startups: [nova],
    mentors: [pendingMentor("Can Kaya"), pendingMentor("Ece Su")],
  });

  it("lists overdue pairs with their coordinator, or the mentor when there is no program", () => {
    const data = overview({
      programs: [stars],
      mentorships: [
        adminMentorship({
          id: "late",
          daysSinceMeeting: 20,
          progressPercent: 40,
          programId: "program-1",
        }),
        adminMentorship({
          id: "never",
          organizationId: "org-9",
          organizationName: "Orbit",
          startDate: "2026-10-21",
        }),
        adminMentorship({ id: "fine", daysSinceMeeting: 3 }),
      ],
    });
    expect(interventionRows(data, t, NOW)).toEqual([
      {
        id: "late",
        kind: HomeInterventionKind.Pair,
        title: "20 gündür görüşme yok — Ayşe Demir ↔ Lumen",
        subtitle: t("pair.subtitle", { program: "ODTÜ Stars" }),
        owner: "Deniz Acar",
        tone: InterventionTone.Red,
        label: "Kritik",
        action: "Koordinatöre git",
        href: "/admin/users?user=coord-1",
        detail: {
          leftTitle: "İlgili takım",
          chips: ["Lumen"],
          pool: "Hedef ilerlemesi %40",
          poolNote: "Son görüşme 20 gün önce",
          action: t("pair.suggestion"),
        },
      },
      expect.objectContaining({
        id: "never",
        title: "21 gündür görüşme yok — Ayşe Demir ↔ Orbit",
        subtitle: t("pair.subtitle", { program: "Program yok" }),
        owner: "Ayşe Demir",
        href: "/admin/users",
        detail: expect.objectContaining({ poolNote: "Kayıtlı görüşme yok" }),
      }),
    ]);
  });

  it("folds bottlenecks with one title into a row, red when any is critical", () => {
    const data = overview({
      programs: [stars, peer],
      requests: [request("org-1"), request("org-2"), request("org-9")],
      bottlenecks: [
        bottleneck({ id: "b-1" }),
        bottleneck({
          id: "b-2",
          title: "fiyatlama",
          organizationId: "org-2",
          organizationName: "Nova",
          severity: BottleneckSeverity.Critical,
        }),
      ],
    });
    const [recurring] = interventionRows(data, t, NOW);
    expect(recurring).toEqual({
      id: "b-1",
      kind: HomeInterventionKind.Bottleneck,
      title: "Tekrarlayan darboğaz — 2 takımda fiyatlama",
      owner: "Deniz Acar",
      tone: InterventionTone.Red,
      label: "Kritik",
      action: "İncele",
      href: "/admin/mentorships/interventions",
      detail: {
        leftTitle: "Etkilenen takımlar",
        chips: ["Lumen", "Nova"],
        pool: "Kabul edilmiş mentor: 5",
        demand: "· talep 2",
        poolNote: "1 davet henüz kabul edilmedi",
        action: t("bottleneck.suggestion"),
      },
    });
  });

  it("shows a single bottleneck outside any program in amber, without demand or invites", () => {
    const data = overview({
      bottlenecks: [
        bottleneck({ organizationId: "org-9", organizationName: "Orbit" }),
      ],
    });
    expect(interventionRows(data, t, NOW)).toEqual([
      expect.objectContaining({
        title: "Fiyatlama",
        owner: "Orbit",
        tone: InterventionTone.Amber,
        label: "Dikkat",
        detail: expect.objectContaining({
          pool: "Kabul edilmiş mentor: 0",
          demand: undefined,
          poolNote: undefined,
        }),
      }),
    ]);
  });

  it("adds one row per program with mentors waiting for approval", () => {
    const data = overview({
      programs: [
        peer,
        adminProgram({
          id: "program-3",
          name: "Ofis",
          coordinatorName: "Deniz Acar",
          mentors: [pendingMentor("Ali Veli")],
        }),
      ],
    });
    expect(interventionRows(data, t, NOW)).toEqual([
      {
        id: "access:Akran",
        kind: HomeInterventionKind.Access,
        title: "Koordinatör müdahalesi gerekenler — 2 ilişki",
        subtitle: "Akran · davet kabul edilmedi",
        owner: "Koordinatör",
        tone: InterventionTone.Neutral,
        label: "Bekliyor",
        action: "Görevlendir",
        href: "/admin/users/mentors",
        detail: {
          leftTitle: "Davet bekleyen mentorlar",
          chips: ["Can Kaya", "Ece Su"],
          pool: "Bekleyen davet: 2",
          action: t("access.suggestion"),
        },
      },
      expect.objectContaining({ id: "access:Ofis", owner: "Deniz Acar" }),
    ]);
  });

  it("is empty when nothing needs attention", () => {
    expect(interventionRows(overview(), t, NOW)).toEqual([]);
  });
});

describe("programHealth", () => {
  it("grades each team red, amber or green", () => {
    const teams = ["org-1", "org-2", "org-3", "org-4"].map((id) =>
      adminStartup({ id }),
    );
    const program = adminProgram({ startups: teams });
    const data = overview({
      programs: [program],
      mentorships: [
        adminMentorship({ id: "late", daysSinceMeeting: 20 }),
        adminMentorship({
          id: "blocked",
          organizationId: "org-2",
          daysSinceMeeting: 2,
        }),
        adminMentorship({
          id: "fine",
          organizationId: "org-4",
          daysSinceMeeting: 2,
        }),
      ],
      bottlenecks: [bottleneck({ organizationId: "org-2" })],
    });
    expect(programHealth(program, data, NOW)).toEqual({
      green: 1,
      amber: 2,
      red: 1,
    });
  });
});

describe("phaseLabel", () => {
  it("says completed, in setup since creation, or the week of mentoring", () => {
    const team = adminStartup({ id: "org-1" });
    const setup = adminProgram({
      createdAt: new Date(2026, 2, 15, 12).toISOString(),
      startups: [team],
    });
    expect(
      phaseLabel(
        adminProgram({ status: ProgramStatus.Completed }),
        overview(),
        t,
        "tr",
        NOW,
      ),
    ).toBe("Tamamlandı");
    expect(phaseLabel(setup, overview(), t, "tr", NOW)).toBe(
      "Kurulum · 15 Mar",
    );
    const started = overview({
      mentorships: [
        adminMentorship({ startDate: "2026-10-21" }),
        adminMentorship({
          id: "november-1",
          organizationId: "org-2",
          startDate: "2026-11-01",
        }),
        adminMentorship({
          id: "november-5",
          organizationId: "org-3",
          startDate: "2026-11-05",
        }),
      ],
    });
    const threeTeams = adminProgram({
      startups: [
        adminStartup({ id: "org-2" }),
        team,
        adminStartup({ id: "org-3" }),
      ],
    });
    expect(phaseLabel(threeTeams, started, t, "tr", NOW)).toBe(
      "Mentorluk · hafta 3",
    );
    const today = overview({
      mentorships: [adminMentorship({ startDate: "2026-11-11" })],
    });
    expect(phaseLabel(setup, today, t, "tr", NOW)).toBe("Mentorluk · hafta 1");
  });
});

describe("peer programs", () => {
  const program = adminProgram({
    id: "peer-1",
    name: "İŞKUR 26-27",
    coordinatorId: "coord-1",
    coordinatorName: "Elif Demir",
  });
  const stale = {
    requestId: "request-1",
    programId: "peer-1",
    programName: "İŞKUR 26-27",
    mentorName: "Mert Demir",
    menteeName: "Ayşe Yıldız",
    waitingDays: 20,
  };
  const peer = {
    programId: "peer-1",
    students: 6,
    mentors: 2,
    activeMatches: 6,
    stale: 1,
    unscheduled: 2,
    unscheduledNotStale: 1,
    waitingRequests: 3,
    flaggedReports: 2,
    firstMatchedAt: new Date(2026, 9, 1).toISOString(),
    staleMatches: [stale],
  };
  const data = overview({ programs: [program], peerPrograms: [peer] });

  it("sums the waiting requests and the matches with no session", () => {
    expect(peerWaiting(data)).toEqual({ requests: 3, unscheduled: 2 });
    expect(peerWaiting(overview())).toEqual({ requests: 0, unscheduled: 0 });
    expect(peerProgramOf(data, "peer-1")).toBe(peer);
    expect(peerProgramOf(data, "other")).toBeUndefined();
  });

  it("names only the non-zero parts of the peer alert", () => {
    expect(peerAlertDetail({ requests: 3, unscheduled: 2 }, t)).toBe(
      "3 talep 3 günden uzun yanıt bekliyor · 2 eşleşmede görüşme yok",
    );
    expect(peerAlertDetail({ requests: 0, unscheduled: 2 }, t)).toBe(
      "2 eşleşmede görüşme yok",
    );
    expect(peerAlertDetail({ requests: 0, unscheduled: 0 }, t)).toBe(
      t("alerts.peerNone"),
    );
  });

  it("owns a stale match outside any known program by the fallback, not its mentor", () => {
    const [row] = interventionRows(
      overview({ peerPrograms: [{ ...peer, flaggedReports: 0 }] }),
      t,
      NOW,
    );

    expect(row?.owner).toBe(t("access.ownerFallback"));
  });

  it("lists each stale match to its coordinator and the program's reports asking for support", () => {
    const rows = interventionRows(data, t, NOW);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      id: "peer:request-1",
      kind: HomeInterventionKind.Pair,
      title: "20 gündür görüşme yok — Mert Demir ↔ Ayşe Yıldız",
      subtitle: "İŞKUR 26-27 · akran eşleşmesi · sıradaki görüşme planlanmadı",
      owner: "Elif Demir",
      tone: InterventionTone.Red,
      href: "/admin/users?user=coord-1",
    });
    expect(rows[0]?.detail?.chips).toEqual(["Ayşe Yıldız"]);
    expect(rows[1]).toMatchObject({
      id: "peer-reports:peer-1",
      kind: HomeInterventionKind.Access,
      title: "2 görüşme raporu koordinatör desteği istiyor",
      tone: InterventionTone.Amber,
      href: "/admin/users?user=coord-1",
    });
  });

  it("adds no report row when no report asks for support", () => {
    const rows = interventionRows(
      overview({
        programs: [program],
        peerPrograms: [{ ...peer, flaggedReports: 0, staleMatches: [] }],
      }),
      t,
      NOW,
    );

    expect(rows).toEqual([]);
  });

  it("grades a peer program by its matches: stale red, without a session amber, never twice", () => {
    expect(programHealth(program, data, NOW)).toEqual({
      green: 4,
      amber: 1,
      red: 1,
    });
    expect(
      programHealth(
        program,
        overview({
          programs: [program],
          peerPrograms: [
            { ...peer, activeMatches: 2, stale: 2, unscheduledNotStale: 0 },
          ],
        }),
        NOW,
      ),
    ).toEqual({ green: 0, amber: 0, red: 2 });
  });

  it("counts a peer program's weeks from its first match", () => {
    expect(phaseLabel(program, data, t, "tr", NOW)).toBe(
      t("phaseMentoring", { weeks: 6 }),
    );
  });
});
