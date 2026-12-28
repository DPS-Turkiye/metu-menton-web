import { IskurTaskKind, IskurTaskStatus } from "@/interfaces/iskur-tasks";
import {
  IskurReportFrequency,
  IskurWeekEventKind,
  IskurWeekReviewerKind,
  IskurWeekStatus,
  IskurWeekTrackingState,
  IskurWorkEntryKind,
  type IskurLeaderDay,
  type IskurLeaderWeek,
  type IskurReportedDay,
  type IskurTrackedWeek,
  type IskurWeek,
  type IskurWeekHistoryEvent,
  type IskurWeekSummary,
  type IskurWeekTracking,
  type IskurWeekTrackingRow,
  type IskurWorkDay,
  type IskurWorkEntry,
} from "@/interfaces/iskur-weeks";
import { IskurTeamRole } from "@/interfaces/iskur-workspace";

export const WEEK_ID = "00000000-0000-4000-8000-0000000000e1";
export const ACTIVITY_ID = "00000000-0000-4000-8000-0000000000f1";

export function createIskurWorkEntry(
  overrides: Partial<IskurWorkEntry> = {},
): IskurWorkEntry {
  return {
    id: "entry-1",
    date: "2026-11-17",
    kind: IskurWorkEntryKind.Team,
    taskId: "task-1",
    supportActivityId: null,
    title: "Sponsor listesi: 10 firma",
    minutes: 180,
    output: "sponsor-listesi.xlsx",
    note: null,
    ...overrides,
  };
}

export function createIskurWeek(overrides: Partial<IskurWeek> = {}): IskurWeek {
  return {
    weekStart: "2026-11-16",
    weekId: WEEK_ID,
    status: IskurWeekStatus.Draft,
    editable: true,
    canSubmit: true,
    submittedAt: null,
    decision: null,
    objection: null,
    reviewer: { userId: "leader-1", fullName: "Zeynep Kaya" },
    split: { totalMinutes: 1350, mentoringMinutes: 360, teamMinutes: 990 },
    totals: { teamMinutes: 180, mentoringMinutes: 160 },
    mentoring: {
      meetingCount: 2,
      meetingMinutes: 65,
      activityMinutes: 95,
      supportMinutes: 0,
      reportsSubmitted: 1,
      reportsDue: 2,
      meetingsAhead: false,
      days: [
        { date: "2026-11-16", minutes: 0 },
        { date: "2026-11-17", minutes: 160 },
        { date: "2026-11-18", minutes: 0 },
        { date: "2026-11-19", minutes: 0 },
        { date: "2026-11-20", minutes: 0 },
        { date: "2026-11-21", minutes: 0 },
        { date: "2026-11-22", minutes: 0 },
      ],
    },
    needsSupportActivity: false,
    entries: [createIskurWorkEntry()],
    tasks: [
      {
        id: "task-1",
        title: "Sponsor listesi: 10 firma",
        kind: IskurTaskKind.Event,
        estimatedMinutes: 120,
        dueDate: "2026-11-20",
        status: IskurTaskStatus.Open,
        needsOutput: true,
        actualMinutes: null,
      },
    ],
    supportActivities: [
      { id: ACTIVITY_ID, title: "Açık ofis saati", description: null },
    ],
    history: [],
    frequency: IskurReportFrequency.Weekly,
    upcomingFrequency: null,
    days: [],
    approvedTotals: null,
    ...overrides,
  };
}

/** Tuesday of the fixture week, with work logged and not sent. */
const reportedDay: IskurReportedDay = {
  date: "2026-11-17",
  status: null,
  missed: false,
  submittedAt: null,
  totals: { teamMinutes: 180, mentoringMinutes: 160 },
  decision: null,
  objection: null,
};

export function createIskurWorkDay(
  overrides: Partial<IskurWorkDay> = {},
): IskurWorkDay {
  return { ...reportedDay, editable: true, canSubmit: true, ...overrides };
}

export function createIskurLeaderDay(
  overrides: Partial<IskurLeaderDay> = {},
): IskurLeaderDay {
  return {
    ...reportedDay,
    status: IskurWeekStatus.Submitted,
    submittedAt: "2026-11-17T15:00:00Z",
    canDecide: true,
    ...overrides,
  };
}

export function createIskurLeaderWeek(
  overrides: Partial<IskurLeaderWeek> = {},
): IskurLeaderWeek {
  return {
    weekId: WEEK_ID,
    weekStart: "2026-11-16",
    person: { userId: "member-1", fullName: "Mert Demir", weeklyDays: 3 },
    status: IskurWeekStatus.Submitted,
    submittedAt: "2026-11-20T15:40:00Z",
    split: { totalMinutes: 1350, mentoringMinutes: 360, teamMinutes: 990 },
    totals: { teamMinutes: 180, mentoringMinutes: 105 },
    team: [
      {
        date: "2026-11-17",
        title: "Sponsor listesi: 10 firma",
        minutes: 180,
        output: "sponsor-listesi.xlsx",
        note: "İlk 6 firma",
        taskStatus: IskurTaskStatus.Open,
        handoverReason: null,
      },
    ],
    mentoring: {
      minutes: 105,
      meetingCount: 2,
      reportsSubmitted: 1,
      reportsDue: 2,
      days: [
        {
          date: "2026-11-17",
          meetingCount: 2,
          reportsSubmitted: 1,
          reportsDue: 2,
          minutes: 75,
          supportActivityTitles: [],
        },
        {
          date: "2026-11-18",
          meetingCount: 0,
          reportsSubmitted: 0,
          reportsDue: 0,
          minutes: 30,
          supportActivityTitles: ["Açık ofis saati"],
        },
      ],
    },
    decision: null,
    objection: null,
    canDecide: true,
    queue: [
      {
        userId: "member-1",
        fullName: "Mert Demir",
        weekId: WEEK_ID,
        status: IskurWeekStatus.Submitted,
        submittedAt: "2026-11-20T15:40:00Z",
        teamMinutes: 180,
        mentoringMinutes: 105,
        days: null,
        missedDays: [],
      },
      {
        userId: "member-2",
        fullName: "Ayşe Yıldız",
        weekId: null,
        status: null,
        submittedAt: null,
        teamMinutes: 0,
        mentoringMinutes: 0,
        days: null,
        missedDays: [],
      },
    ],
    history: [],
    frequency: IskurReportFrequency.Weekly,
    days: [],
    ...overrides,
  };
}

/** A week sent, sent back, objected to, sent again and approved: one step of every kind. */
export function createIskurWeekHistory(): IskurWeekHistoryEvent[] {
  const intern = { userId: "member-1", fullName: "Mert Demir" };
  const leader = { userId: "leader-1", fullName: "Zeynep Kaya" };
  const plain = {
    date: null,
    text: null,
    timeMatchesWork: null,
    effortDocumented: null,
    outputsSufficient: null,
  };
  const checked = {
    date: null,
    timeMatchesWork: true,
    effortDocumented: true,
    outputsSufficient: false,
  };
  return [
    {
      ...plain,
      step: 0,
      kind: IskurWeekEventKind.Submitted,
      at: "2026-11-20T15:40:00Z",
      by: intern,
    },
    {
      ...checked,
      step: 1,
      kind: IskurWeekEventKind.Revision,
      at: "2026-11-21T09:00:00Z",
      by: leader,
      text: "Çıktı bağlantısı eksik",
    },
    {
      ...plain,
      step: 2,
      kind: IskurWeekEventKind.Objection,
      at: "2026-11-21T10:00:00Z",
      by: intern,
      text: "Bağlantıyı notta paylaştım",
    },
    {
      ...plain,
      step: 3,
      kind: IskurWeekEventKind.Submitted,
      at: "2026-11-21T11:00:00Z",
      by: intern,
    },
    {
      ...checked,
      step: 4,
      kind: IskurWeekEventKind.Approved,
      at: "2026-11-22T08:00:00Z",
      by: null,
      text: null,
    },
  ];
}

export const TEAM_MEDIA = "team-media";
export const TEAM_DIGITAL = "team-digital";
export const LEADER_ZEYNEP = { userId: "leader-1", fullName: "Zeynep Kaya" };
export const LEADER_KAAN = { userId: "leader-2", fullName: "Kaan Yurt" };

export function createTrackedWeek(
  overrides: Partial<IskurTrackedWeek> = {},
): IskurTrackedWeek {
  return {
    state: IskurWeekTrackingState.NotSent,
    weekId: null,
    submittedAt: null,
    waitingDays: 0,
    decidedBy: null,
    decidedAt: null,
    objected: false,
    days: null,
    ...overrides,
  };
}

export function createTrackingRow(
  overrides: Partial<IskurWeekTrackingRow> = {},
): IskurWeekTrackingRow {
  return {
    userId: "member-1",
    fullName: "Mert Demir",
    teamId: TEAM_MEDIA,
    role: IskurTeamRole.Member,
    reviewerKind: IskurWeekReviewerKind.Leader,
    reviewers: [LEADER_ZEYNEP],
    thisWeek: createTrackedWeek(),
    lastWeek: createTrackedWeek({
      state: IskurWeekTrackingState.Approved,
      weekId: "week-mert-last",
      submittedAt: "2026-11-20T10:00:00Z",
      decidedBy: LEADER_ZEYNEP,
      decidedAt: "2026-11-21T10:00:00Z",
    }),
    ...overrides,
  };
}

/** Mert approved; Ayşe waiting six days on Kaan; Zeynep (a leader) waiting a day on the coordinators. */
export function createIskurWeekTracking(
  overrides: Partial<IskurWeekTracking> = {},
): IskurWeekTracking {
  return {
    thisWeek: "2026-11-23",
    lastWeek: "2026-11-16",
    waitDays: 3,
    teams: [
      { id: TEAM_MEDIA, name: "Medya ve Kreatif Üretim" },
      { id: TEAM_DIGITAL, name: "Dijital Dönüşüm" },
    ],
    leaders: [LEADER_KAAN, LEADER_ZEYNEP],
    rows: [
      createTrackingRow({
        userId: "member-2",
        fullName: "Ayşe Yıldız",
        reviewers: [LEADER_KAAN],
        lastWeek: createTrackedWeek({
          state: IskurWeekTrackingState.Waiting,
          weekId: "week-ayse-last",
          submittedAt: "2026-11-20T10:00:00Z",
          waitingDays: 6,
        }),
      }),
      createTrackingRow(),
      createTrackingRow({
        userId: LEADER_ZEYNEP.userId,
        fullName: LEADER_ZEYNEP.fullName,
        role: IskurTeamRole.Leader,
        reviewerKind: IskurWeekReviewerKind.Coordinator,
        reviewers: [],
        lastWeek: createTrackedWeek({
          state: IskurWeekTrackingState.Waiting,
          weekId: "week-zeynep-last",
          submittedAt: "2026-11-25T10:00:00Z",
          waitingDays: 1,
        }),
      }),
      createTrackingRow({
        userId: "member-3",
        fullName: "Deniz Arslan",
        teamId: TEAM_DIGITAL,
        reviewerKind: IskurWeekReviewerKind.Coordinator,
        reviewers: [],
        lastWeek: createTrackedWeek(),
      }),
    ],
    olderWaiting: [],
    ...overrides,
  };
}

export function createIskurWeekSummary(
  overrides: Partial<IskurWeekSummary> = {},
): IskurWeekSummary {
  return {
    programId: "p1",
    programName: "İŞKUR Güz 2026",
    lastWeek: "2026-11-16",
    notSentLastWeek: 2,
    waitingLong: 1,
    waitDays: 3,
    ...overrides,
  };
}
