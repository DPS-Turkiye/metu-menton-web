import { clientText } from "@/i18n/client-texts";
import {
  ProgramLifecycle,
  type CoordinatorProgram,
  type CoordinatorProgramDetail,
  type ProgramPhaseInput,
  type ProgramRules,
  type UpdateProgramDetailsInput,
} from "@/interfaces/coordinator-program";
import { ProgramFeature, ProgramType } from "@/interfaces/program";
import {
  COORDINATOR_MENTORSHIPS_LIST_HREF,
  COORDINATOR_PEER_MATCHES_HREF,
} from "@/lib/coordinator-peer-matches";
import { formatMonthRange, type ProgramsT } from "@/lib/coordinator-programs";
import {
  isOfficeHoursOnly,
  openFeaturesOf,
  programFeaturesOf,
} from "@/lib/program-features";

export enum ProgramTab {
  Overview = "OVERVIEW",
  Participants = "PARTICIPANTS",
  Teams = "TEAMS",
  MentorPool = "MENTOR_POOL",
  Students = "STUDENTS",
  PeerMentors = "PEER_MENTORS",
  IskurTeams = "ISKUR_TEAMS",
  IskurChannels = "ISKUR_CHANNELS",
  Academics = "ACADEMICS",
  Matching = "MATCHING",
  Appointments = "APPOINTMENTS",
  Approvals = "APPROVALS",
  Reports = "REPORTS",
  Settings = "SETTINGS",
}

/**
 * The sub-tabs under Katılımcılar; Girişim's two and the peer program's two have screens so far.
 * They are program tabs too, so the sub-tab row can compare one with the current tab.
 */
export const ParticipantTab = {
  Teams: ProgramTab.Teams,
  MentorPool: ProgramTab.MentorPool,
  Students: ProgramTab.Students,
  PeerMentors: ProgramTab.PeerMentors,
  IskurTeams: ProgramTab.IskurTeams,
  IskurChannels: ProgramTab.IskurChannels,
  Academics: ProgramTab.Academics,
} as const;
export type ParticipantTab =
  (typeof ParticipantTab)[keyof typeof ParticipantTab];

export enum SettingsSection {
  General = "GENERAL",
  Features = "FEATURES",
  Curriculum = "CURRICULUM",
  Coordinators = "COORDINATORS",
  Rules = "RULES",
  Eligibility = "ELIGIBILITY",
  Training = "TRAINING",
  PeerRequests = "PEER_REQUESTS",
  PeerCategories = "PEER_CATEGORIES",
  Archive = "ARCHIVE",
}

/**
 * The sections Program Ayarları shows: Katılım (who may join), the Akran Mentoru training and the categories only with
 * Akran Mentörlüğü (or for a startup program's Katılım), the features only for a semester, and a draft has no Arşiv.
 * Mentorluk talepleri only where the backend gives the program that switch.
 */
export function settingsSections(
  program: Pick<
    CoordinatorProgram,
    "type" | "features" | "myFeatures" | "lifecycle"
  >,
  requestsSwitch = false,
) {
  const startup = program.type === ProgramType.StartupMentoring;
  const peer = openFeaturesOf(program).includes(ProgramFeature.PeerMentoring);
  return Object.values(SettingsSection).filter(
    (section) =>
      (section !== SettingsSection.Features ||
        program.type === ProgramType.Semester) &&
      (section !== SettingsSection.Eligibility || startup || peer) &&
      (section !== SettingsSection.Training || peer) &&
      (section !== SettingsSection.PeerRequests || requestsSwitch) &&
      (section !== SettingsSection.PeerCategories || peer) &&
      (section !== SettingsSection.Archive ||
        program.lifecycle !== ProgramLifecycle.Draft),
  );
}

const PARTICIPANT_PAGES = [
  ProgramTab.Participants,
  ProgramTab.Teams,
  ProgramTab.MentorPool,
  ProgramTab.Students,
  ProgramTab.PeerMentors,
  ProgramTab.IskurTeams,
  ProgramTab.IskurChannels,
  ProgramTab.Academics,
];

/** The features the tabs follow for a program that is not a startup program. */
function tabFeatures(detail: CoordinatorProgramDetail) {
  const features = openFeaturesOf(detail.program);
  return {
    peer: features.includes(ProgramFeature.PeerMentoring),
    iskur: features.includes(ProgramFeature.Iskur),
    officeHours: features.includes(ProgramFeature.OfficeHours),
  };
}

/** Whether Katılımcılar › Öğrenciler lists who asked the academicians (Office Hours without Akran Mentörlüğü). */
export function studentsAreOfficeHours(detail: CoordinatorProgramDetail) {
  const { peer, officeHours } = tabFeatures(detail);
  return officeHours && !peer;
}

/**
 * The shared tabs, adapted to the program: Girişim keeps its screens under Katılımcılar; otherwise Akran Mentörlüğü
 * brings Eşleşmeler and Onaylar, and Office Hours brings Randevular.
 */
export function programTabs(
  detail: CoordinatorProgramDetail,
  programId: string,
) {
  const base = `/coordinator/programs/${encodeURIComponent(programId)}`;
  const settings = {
    id: ProgramTab.Settings,
    href: `${base}/settings`,
    count: null,
  };
  if (detail.program.type === ProgramType.StartupMentoring) {
    return [
      { id: ProgramTab.Overview, href: base, count: null },
      { id: ProgramTab.Participants, href: `${base}/teams`, count: null },
      {
        id: ProgramTab.Matching,
        href: `${base}/matching`,
        count: detail.program.awaitingMatchCount,
      },
      {
        id: ProgramTab.Approvals,
        href: `${base}/approvals`,
        count: detail.pendingApprovalCount,
      },
      settings,
    ];
  }
  const { peer, officeHours } = tabFeatures(detail);
  const firstParticipants = participantTabs(detail, programId)[0];
  return [
    { id: ProgramTab.Overview, href: base, count: null },
    ...(firstParticipants
      ? [
          {
            id: ProgramTab.Participants,
            href: firstParticipants.href,
            count: null,
          },
        ]
      : []),
    ...(peer
      ? [{ id: ProgramTab.Matching, href: `${base}/matching`, count: null }]
      : []),
    ...(officeHours
      ? [
          {
            id: ProgramTab.Appointments,
            href: `${base}/appointments`,
            count: null,
          },
        ]
      : []),
    ...(peer
      ? [
          {
            id: ProgramTab.Approvals,
            href: `${base}/approvals`,
            count: detail.pendingApprovalCount,
          },
        ]
      : []),
    settings,
  ];
}

/**
 * The ODTÜ tab row: the shared tabs with Raporlar as a tab before Program Ayarları, where the Teknokent header keeps
 * it as a button.
 */
export function odtuProgramTabs(
  detail: CoordinatorProgramDetail,
  programId: string,
) {
  const base = `/coordinator/programs/${encodeURIComponent(programId)}`;
  const tabs = programTabs(detail, programId);
  // Raporlar are the peer reports; without Akran Mentörlüğü the backend closes them.
  if (
    detail.program.type !== ProgramType.StartupMentoring &&
    !tabFeatures(detail).peer
  ) {
    return tabs;
  }
  // The tab opens the mentor reports; the program's numbers stay one link away on that page.
  const reports = {
    id: ProgramTab.Reports,
    href:
      detail.program.type === ProgramType.StartupMentoring
        ? `${base}/report`
        : `${base}/peer-reports`,
    count: null,
  };
  const settings = tabs.findIndex((item) => item.id === ProgramTab.Settings);
  return [...tabs.slice(0, settings), reports, ...tabs.slice(settings)];
}

/** Takımlar and Mentor Havuzu light up the Katılımcılar tab. */
export function isActiveTab(item: ProgramTab, current: ProgramTab) {
  return (
    item === current ||
    (item === ProgramTab.Participants && PARTICIPANT_PAGES.includes(current))
  );
}

export function isParticipantsTab(tab: ProgramTab) {
  return PARTICIPANT_PAGES.includes(tab);
}

/** Teams and mentors the program lists but does not count yet; null until their lists have loaded. */
export type ProgramWaitingCounts = {
  teams: number | null;
  mentors: number | null;
};

export const NO_WAITING_COUNTS: ProgramWaitingCounts = {
  teams: null,
  mentors: null,
};

/** Katılımcılar's sub-tabs, by the program's features; the ones without a screen yet have no link. */
export function participantTabs(
  detail: CoordinatorProgramDetail,
  programId: string,
  waiting: ProgramWaitingCounts = NO_WAITING_COUNTS,
): {
  id: ParticipantTab;
  href: string;
  count: number | null;
  waiting?: number | null;
}[] {
  const base = `/coordinator/programs/${encodeURIComponent(programId)}`;
  if (detail.program.type === ProgramType.StartupMentoring) {
    return [
      {
        id: ParticipantTab.Teams,
        href: `${base}/teams`,
        count: detail.program.teamCount,
        waiting: waiting.teams,
      },
      {
        id: ParticipantTab.MentorPool,
        href: `${base}/mentors`,
        count: detail.program.mentorCount,
        waiting: waiting.mentors,
      },
    ];
  }
  const { peer, iskur, officeHours } = tabFeatures(detail);
  const tab = (id: ParticipantTab, path: string) => ({
    id,
    href: `${base}/${path}`,
    count: null,
  });
  return [
    ...(peer
      ? [
          tab(ParticipantTab.Students, "students"),
          tab(ParticipantTab.PeerMentors, "peer-mentors"),
        ]
      : []),
    ...(iskur
      ? [
          tab(ParticipantTab.IskurTeams, "iskur"),
          tab(ParticipantTab.IskurChannels, "iskur/messages"),
        ]
      : []),
    ...(officeHours ? [tab(ParticipantTab.Academics, "academics")] : []),
    ...(officeHours && !peer ? [tab(ParticipantTab.Students, "students")] : []),
  ];
}

/**
 * Where a tab URL the program does not show should go instead, or null when it shows it. Keeps a typed or old link
 * (or a feature switched off since) from opening another program's screen or a wrong empty state.
 */
export function misplacedTabHref(
  detail: CoordinatorProgramDetail,
  programId: string,
  tab: ProgramTab,
): string | null {
  const base = `/coordinator/programs/${encodeURIComponent(programId)}`;
  if (detail.program.type === ProgramType.StartupMentoring) {
    if (
      tab === ProgramTab.Participants ||
      tab === ProgramTab.Students ||
      tab === ProgramTab.PeerMentors ||
      tab === ProgramTab.IskurTeams ||
      tab === ProgramTab.IskurChannels ||
      tab === ProgramTab.Academics
    )
      return `${base}/teams`;
    if (tab === ProgramTab.Appointments) return `${base}/matching`;
    return null;
  }
  if (tab === ProgramTab.Overview || tab === ProgramTab.Settings) return null;
  if (tab === ProgramTab.Reports) return tabFeatures(detail).peer ? null : base;
  const participants = participantTabs(detail, programId);
  if (PARTICIPANT_PAGES.includes(tab)) {
    if (participants.some((item) => item.id === tab)) return null;
    return participants[0]?.href ?? base;
  }
  const shown = programTabs(detail, programId);
  if (shown.some((item) => item.id === tab)) return null;
  const { peer, officeHours } = tabFeatures(detail);
  if (tab === ProgramTab.Matching && officeHours) return `${base}/appointments`;
  if (tab === ProgramTab.Appointments && peer) return `${base}/matching`;
  return base;
}

/**
 * Girişim has screens behind its tabs; the other programs have their Katılımcılar lists, with Office Hours
 * Randevular, and while peer mentoring runs Genel Bakış; the rest an empty state.
 */
export function hasTabContent(
  detail: CoordinatorProgramDetail,
  tab: ProgramTab,
) {
  return (
    detail.program.type === ProgramType.StartupMentoring ||
    tab === ProgramTab.Settings ||
    (tab === ProgramTab.Overview && detail.peer != null) ||
    (tab === ProgramTab.Appointments && tabFeatures(detail).officeHours) ||
    (tab === ProgramTab.Reports && tabFeatures(detail).peer) ||
    participantTabs(detail, "").some((item) => item.id === tab)
  );
}

/** "Şub 2026 – Ara 2026 · Mentorluk dönemi, hafta 6/16 · Koordinatörler: Elif Demir, Burcu Şen". */
export function programHeaderLine(
  detail: CoordinatorProgramDetail,
  t: ProgramsT,
  locale: string,
) {
  const program = detail.program;
  const parts: string[] = [];
  const range = formatMonthRange(program.startDate, program.endDate, locale);
  if (range) parts.push(range);
  if (program.currentPhase) {
    parts.push(
      program.currentWeek && program.totalWeeks
        ? t("phaseWeek", {
            phase: program.currentPhase.name,
            current: program.currentWeek,
            total: program.totalWeeks,
          })
        : program.currentPhase.name,
    );
  }
  if (detail.coordinators.length > 0) {
    parts.push(
      t("coordinators", {
        count: detail.coordinators.length,
        names: detail.coordinators
          .map((coordinator) => coordinator.fullName)
          .join(", "),
      }),
    );
  }
  return parts.join(" · ");
}

/**
 * The health bar's three parts. A running peer program grades its matches by the coordinator home's rules: on track,
 * no session yet, and stale; a program's team mentorships stay out of it.
 */
export function overviewHealth(
  detail: CoordinatorProgramDetail,
): CoordinatorProgramDetail["health"] {
  const peer = detail.peer;
  if (!peer) return detail.health;
  return {
    healthy: peer.onTrack,
    followUp: peer.unscheduledNotStale,
    risky: peer.stale,
    riskyTopics: [],
  };
}

/** The widths of the healthy / follow-up / risky bar, as percentages that add up to 100. */
export function healthShares(health: CoordinatorProgramDetail["health"]) {
  const total = health.healthy + health.followUp + health.risky;
  if (total === 0) return { healthy: 0, followUp: 0, risky: 0, total };
  const pct = (value: number) => (value / total) * 100;
  return {
    healthy: pct(health.healthy),
    followUp: pct(health.followUp),
    risky: pct(health.risky),
    total,
  };
}

export type OverviewAction = {
  key: string;
  title: string;
  detail: string;
  tone: "orange" | "blue" | "both";
  target: { label: string; href: string | null };
};

/** The Genel Bakış action cards: only the ones that currently need someone. */
export function overviewActions(
  detail: CoordinatorProgramDetail,
  t: ProgramsT,
): OverviewAction[] {
  const actions: OverviewAction[] = [...peerActions(detail, t)];
  if (detail.program.awaitingMatchCount > 0) {
    const oldest = detail.awaitingTeams[0];
    actions.push({
      key: "awaiting",
      title: t("actions.awaitingTitle", {
        count: detail.program.awaitingMatchCount,
      }),
      detail: oldest
        ? t("actions.awaitingDetail", {
            days: oldest.waitingDays,
            name: oldest.name,
          })
        : t("actions.awaitingNone"),
      tone: "orange",
      target: {
        label: t("actions.matching"),
        href: `/coordinator/programs/${encodeURIComponent(detail.program.id)}/matching`,
      },
    });
  }
  if (detail.mentors.pending > 0) {
    actions.push({
      key: "pending-mentors",
      title: t("actions.pendingTitle", { count: detail.mentors.pending }),
      detail: t("actions.pendingDetail"),
      tone: "blue",
      target: {
        label: t("actions.mentorPool"),
        href: `/coordinator/programs/${encodeURIComponent(detail.program.id)}/mentors`,
      },
    });
  }
  if (detail.missingNoteMeetings > 0) {
    actions.push({
      key: "missing-notes",
      title: t("actions.notesTitle", { count: detail.missingNoteMeetings }),
      detail: t("actions.notesDetail"),
      tone: "both",
      target: {
        label: t("actions.mentorships"),
        href: COORDINATOR_MENTORSHIPS_LIST_HREF,
      },
    });
  }
  return actions;
}

// TEST UI: placeholder until the design team's screen; replace when it arrives.
/** The coordinator home's three peer lists for this program, each with its count and where it is worked through. */
function peerActions(
  detail: CoordinatorProgramDetail,
  t: ProgramsT,
): OverviewAction[] {
  const peer = detail.peer;
  if (!peer) return [];
  const base = `/coordinator/programs/${encodeURIComponent(detail.program.id)}`;
  const actions: OverviewAction[] = [];
  if (peer.reportsToReview > 0) {
    actions.push({
      key: "peer-reports",
      title: t("actions.peerReportsTitle", { count: peer.reportsToReview }),
      detail: t("actions.peerReportsDetail"),
      tone: "blue",
      target: { label: t("actions.peerReports"), href: `${base}/peer-reports` },
    });
  }
  if (peer.unscheduled > 0) {
    actions.push({
      key: "peer-unscheduled",
      title: t("actions.unscheduledTitle", { count: peer.unscheduled }),
      detail: t("actions.unscheduledDetail"),
      tone: "both",
      target: {
        label: t("actions.peerMatches"),
        href: COORDINATOR_PEER_MATCHES_HREF,
      },
    });
  }
  if (peer.waitingRequests > 0) {
    actions.push({
      key: "peer-waiting",
      title: t("actions.waitingRequestsTitle", {
        count: peer.waitingRequests,
      }),
      detail: t("actions.waitingRequestsDetail"),
      tone: "orange",
      target: { label: t("actions.matching"), href: `${base}/matching` },
    });
  }
  return actions;
}

/** One row of Yaklaşan tarihler: a program event, or a peer program's next weekly report deadline. */
export type UpcomingDate = {
  key: string;
  title: string;
  description: string | null;
  startsAt: string;
};

/** The program's coming events with a peer program's next weekly report deadline among them, soonest first. */
export function upcomingDates(
  detail: CoordinatorProgramDetail,
  t: ProgramsT,
): UpcomingDate[] {
  const dates: UpcomingDate[] = detail.upcomingEvents.map((event) => ({
    key: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt,
  }));
  if (detail.peer) {
    dates.push({
      key: "peer-report-due",
      title: t("overview.reportDue"),
      description: t("overview.reportDueDetail"),
      startsAt: detail.peer.nextReportDue,
    });
  }
  return dates.sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
  );
}

/** One group of the distribution card, with its bars. */
export type DistributionGroup = {
  key: string;
  title: string;
  tone: "orange" | "blue";
  rows: { label: string; value: number }[];
  total: number;
};

function group(
  key: string,
  title: string,
  tone: DistributionGroup["tone"],
  rows: DistributionGroup["rows"],
): DistributionGroup {
  const sum = rows.reduce((total, row) => total + row.value, 0);
  return { key, title, tone, rows, total: Math.max(sum, 1) };
}

/** Teams and mentors, or for a running peer program its students and peer mentors. */
export function overviewDistribution(
  detail: CoordinatorProgramDetail,
  t: ProgramsT,
): { title: string; groups: DistributionGroup[] } {
  const peer = detail.peer;
  if (peer) {
    return {
      title: t("overview.distributionPeer"),
      groups: [
        group("students", t("overview.students"), "orange", [
          { label: t("overview.studentsMatched"), value: peer.studentsMatched },
          { label: t("overview.studentsWaiting"), value: peer.studentsWaiting },
        ]),
        group("peer-mentors", t("overview.peerMentors"), "blue", [
          {
            label: t("overview.mentorsWithMatches"),
            value: peer.mentorsWithMatches,
          },
          {
            label: t("overview.mentorsWithoutMatches"),
            value: peer.mentorsWithoutMatches,
          },
        ]),
      ],
    };
  }
  const mentors = detail.mentors;
  return {
    title: t("overview.distribution"),
    groups: [
      group("teams", t("overview.teams"), "orange", [
        { label: t("overview.mentored"), value: detail.teams.mentored },
        {
          label: t("overview.awaitingMatch"),
          value: detail.teams.awaitingMatch,
        },
      ]),
      group("mentors", t("overview.mentors"), "blue", [
        { label: t("overview.withCapacity"), value: mentors.withCapacity },
        { label: t("overview.full"), value: mentors.full },
        { label: t("overview.idle"), value: mentors.idle },
        { label: t("overview.pending"), value: mentors.pending },
      ]),
    ],
  };
}

/** "17" and "EYL" for the date tiles of Yaklaşan tarihler. */
export function dateTile(value: string, locale: string) {
  const date = new Date(value);
  return {
    day: String(date.getDate()),
    month: new Intl.DateTimeFormat(locale, { month: "short" })
      .format(date)
      .replace(".", "")
      .toLocaleUpperCase(locale),
  };
}

export const RULE_LIMITS = {
  meetingFrequencyDays: { min: 1, max: 90 },
  staleAfterDays: { min: 1, max: 180 },
  communicationGapDays: { min: 1, max: 180 },
  bottleneckFlagDays: { min: 1, max: 365 },
  defaultMentorCapacity: { min: 1, max: 20 },
  inactiveAfterDays: { min: 1, max: 90 },
  iskurHoursMinPercent: { min: 5, max: 100 },
  unansweredMessageDays: { min: 1, max: 30 },
} as const;

/** The percentage rule moves in steps of five. */
export const PERCENT_STEP = 5;

/**
 * Which coordinator-warning rules Program Ayarları shows: the inactive-student days wherever peer mentoring or İŞKUR
 * runs, the hours share and the reply days only where İŞKUR runs.
 */
export function warningRules(program: {
  type: ProgramType;
  features?: readonly ProgramFeature[] | null | undefined;
}) {
  const features = programFeaturesOf(program);
  const iskur = features.includes(ProgramFeature.Iskur);
  return {
    inactive: iskur || features.includes(ProgramFeature.PeerMentoring),
    iskur,
  };
}

export function stepDays(
  value: number,
  delta: number,
  limits: { min: number; max: number },
) {
  return Math.min(limits.max, Math.max(limits.min, value + delta));
}

export type PhaseDraft = ProgramPhaseInput & { key: string };

export type ProgramSettingsDraft = UpdateProgramDetailsInput & ProgramRules;

let phaseKeySeed = 0;
function phaseKey() {
  phaseKeySeed += 1;
  return `new-phase-${phaseKeySeed}`;
}

export function settingsDraftOf(
  detail: CoordinatorProgramDetail,
): ProgramSettingsDraft {
  const program = detail.program;
  return {
    name: program.name,
    description: program.description,
    startDate: program.startDate,
    endDate: program.endDate,
    ...detail.rules,
  };
}

export function savedPhases(detail: CoordinatorProgramDetail): PhaseDraft[] {
  return detail.program.phases.map((phase) => ({
    key: phase.id,
    id: phase.id,
    name: phase.name,
    startDate: phase.startDate,
    endDate: phase.endDate,
    expectedOutput: phase.expectedOutput ?? null,
  }));
}

export function emptyPhase(): PhaseDraft {
  return {
    key: phaseKey(),
    id: null,
    name: "",
    startDate: null,
    endDate: null,
    expectedOutput: null,
  };
}

export const MAX_PHASES = 12;

/** The first problem with the draft, or null when it can be saved. */
export function settingsDraftError(draft: ProgramSettingsDraft) {
  if (!draft.name.trim()) return clientText("programSettings.nameRequired");
  if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
    return clientText("programSettings.endBeforeStart");
  }
  return null;
}

/** The first problem with one phase in the Müfredat & fazlar drawer, or null. */
export function phaseDraftError(phase: PhaseDraft) {
  if (!phase.name.trim()) return clientText("programSettings.phaseName");
  if (phase.startDate && phase.endDate && phase.endDate < phase.startDate) {
    return clientText("programSettings.phaseDates", {
      name: phase.name.trim(),
    });
  }
  return null;
}

export function detailsInput(
  draft: ProgramSettingsDraft,
): UpdateProgramDetailsInput {
  return {
    name: draft.name.trim(),
    description: draft.description?.trim() || null,
    startDate: draft.startDate || null,
    endDate: draft.endDate || null,
    meetingFrequencyDays: draft.meetingFrequencyDays,
    staleAfterDays: draft.staleAfterDays,
    meetingNoteRequired: draft.meetingNoteRequired,
    autoMatchSuggestions: draft.autoMatchSuggestions,
    defaultMentorCapacity: draft.defaultMentorCapacity,
    communicationGapDays: draft.communicationGapDays,
    bottleneckFlagDays: draft.bottleneckFlagDays,
    eligibleEmailDomain: draft.eligibleEmailDomain?.trim() ?? "",
    rosterOnly: draft.rosterOnly,
    individualMentees: draft.individualMentees,
    inactiveAfterDays: draft.inactiveAfterDays,
    iskurHoursMinPercent: draft.iskurHoursMinPercent,
    unansweredMessageDays: draft.unansweredMessageDays,
  };
}

/** Addresses pasted into the program list: one per line, or separated by commas, semicolons or spaces. */
export function parseEmailList(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((email) => email.trim())
    .filter(Boolean);
}

export function phasesInput(phases: PhaseDraft[]): ProgramPhaseInput[] {
  return phases.map((phase) => ({
    id: phase.id ?? null,
    name: phase.name.trim(),
    startDate: phase.startDate || null,
    endDate: phase.endDate || null,
    expectedOutput: phase.expectedOutput?.trim() || null,
  }));
}

/**
 * The ODTÜ header line: the dates (Office Hours runs university-wide, so it says so instead), then who coordinates.
 * "Eyl 2026 – Oca 2027 · Koordinatör: Elif Demir", "Üniversite geneli · Koordinatör: Elif Demir".
 */
export function odtuProgramHeaderLine(
  detail: CoordinatorProgramDetail,
  t: ProgramsT,
  locale: string,
) {
  const program = detail.program;
  const parts: string[] = [];
  const range = isOfficeHoursOnly(program)
    ? t("universityWide")
    : formatMonthRange(program.startDate, program.endDate, locale);
  if (range) parts.push(range);
  if (detail.coordinators.length > 0) {
    parts.push(
      t("coordinators", {
        count: detail.coordinators.length,
        names: detail.coordinators
          .map((coordinator) => coordinator.fullName)
          .join(", "),
      }),
    );
  }
  return parts.join(" · ");
}

/**
 * The programs the header's picker offers, by name. The current one is always there, even before the list has
 * loaded, so the picker never shows an empty choice.
 */
export function programSwitcherOptions(
  programs: readonly Pick<CoordinatorProgram, "id" | "name">[],
  currentId: string,
  currentName = "",
) {
  const options = [...programs]
    .sort((a, b) => a.name.localeCompare(b.name, "tr"))
    .map((program) => ({ value: program.id, label: program.name }));
  if (!options.some((option) => option.value === currentId)) {
    options.unshift({ value: currentId, label: currentName });
  }
  return options;
}
