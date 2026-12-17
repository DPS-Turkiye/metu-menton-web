import type { useTranslations } from "next-intl";

import {
  BottleneckSeverity,
  type AdminBottleneck,
  type AdminOverview,
  type AdminPeerProgram,
  type AdminProgram,
  type AdminStartup,
} from "@/interfaces/admin-overview";
import { ProgramFeature, ProgramStatus } from "@/interfaces/program";
import {
  activeMentorshipFor,
  coordinatorUsersHref,
  daysSince,
  needsAttention,
  pendingMemberships,
  programForOrganization,
  programOfMentorship,
} from "@/lib/admin-model";
import { USER_TAB_HREFS } from "@/lib/admin-users";
import { hasFeature } from "@/lib/program-features";
import {
  HomeInterventionKind,
  HomeProgramScope,
  InterventionTone,
} from "@/types/admin-home";
import { UserTab } from "@/types/admin-users";

export type HomeT = ReturnType<typeof useTranslations<"adminHome">>;

/** One row of the home page's intervention list, with what its expanded panel shows. */
export type Intervention = {
  id: string;
  kind: HomeInterventionKind;
  title: string;
  subtitle?: string;
  owner: string;
  tone: InterventionTone;
  label: string;
  action: string;
  href: string;
  detail?: {
    leftTitle: string;
    chips: string[];
    pool: string;
    demand?: string | undefined;
    poolNote?: string | undefined;
    action: string;
  };
};

export const HOME_PROGRAM_SCOPES = Object.values(HomeProgramScope);

const WEEK_MS = 7 * 86_400_000;

const INTERVENTIONS_HREF = "/admin/mentorships/interventions";
const MENTORS_HREF = USER_TAB_HREFS[UserTab.Mentors];

/** The running peer programs' matches; none in a program report. */
export function peerProgramsOf(data: AdminOverview) {
  return data.peerPrograms ?? [];
}

/** The peer side of a program, when it runs peer mentoring. */
export function peerProgramOf(data: AdminOverview, programId: string) {
  return peerProgramsOf(data).find((item) => item.programId === programId);
}

/**
 * The Katılımcılar cell: a peer program counts its students and akran mentors; any other program its teams (on Hocam
 * a student's own team) and mentors.
 */
export function programParticipants(
  program: AdminProgram,
  data: AdminOverview,
) {
  const running = peerProgramOf(data, program.id);
  if (running) {
    return { students: running.students, mentors: running.mentors, peer: true };
  }
  return {
    students: program.startupCount,
    mentors: program.acceptedMentorCount,
    peer: hasFeature(program, ProgramFeature.PeerMentoring),
  };
}

/** Over every running peer program: requests unanswered for over three days, and matches with no session. */
export function peerWaiting(data: AdminOverview) {
  return peerProgramsOf(data).reduce(
    (sum, item) => ({
      requests: sum.requests + item.waitingRequests,
      unscheduled: sum.unscheduled + item.unscheduled,
    }),
    { requests: 0, unscheduled: 0 },
  );
}

/** The peer alert's detail: only the parts that are not zero. */
export function peerAlertDetail(
  waiting: { requests: number; unscheduled: number },
  t: HomeT,
) {
  const parts = [
    waiting.requests
      ? t("alerts.peerRequests", { count: waiting.requests })
      : null,
    waiting.unscheduled
      ? t("alerts.peerUnscheduled", { count: waiting.unscheduled })
      : null,
  ].filter((part) => part != null);
  return parts.length ? parts.join(" · ") : t("alerts.peerNone");
}

/** How many programs the waiting teams are spread over. */
export function waitingProgramCount(waiting: AdminStartup[]) {
  return new Set(waiting.map((item) => item.programName)).size;
}

/** The row opened when the page loads: the first bottleneck, if any. */
export function initialOpenIntervention(rows: Intervention[]) {
  return (
    rows.find((row) => row.kind === HomeInterventionKind.Bottleneck)?.id ?? null
  );
}

export function programsInScope(
  programs: AdminProgram[],
  scope: HomeProgramScope,
) {
  return programs.filter((program) => {
    if (scope === HomeProgramScope.Active) {
      return program.status === ProgramStatus.Active;
    }
    if (scope === HomeProgramScope.Completed) {
      return program.status === ProgramStatus.Completed;
    }
    return true;
  });
}

function pairRows(data: AdminOverview, t: HomeT, now: Date): Intervention[] {
  return data.mentorships
    .filter((item) => needsAttention(item, now))
    .map((item) => {
      const program = programOfMentorship(data, item);
      const days = item.daysSinceMeeting ?? daysSince(item.startDate, now);
      return {
        id: item.id,
        kind: HomeInterventionKind.Pair,
        title: t("pair.title", {
          days,
          mentor: item.mentorName,
          team: item.organizationName,
        }),
        subtitle: t("pair.subtitle", {
          program: program?.name ?? t("pair.noProgram"),
        }),
        owner: program?.coordinatorName ?? item.mentorName,
        tone: InterventionTone.Red,
        label: t("critical"),
        action: t("pair.action"),
        href: coordinatorUsersHref(program),
        detail: {
          leftTitle: t("pair.leftTitle"),
          chips: [item.organizationName],
          pool: t("pair.progress", { percent: item.progressPercent }),
          poolNote:
            item.daysSinceMeeting == null
              ? t("pair.noMeeting")
              : t("pair.lastMeeting", { days: item.daysSinceMeeting }),
          action: t("pair.suggestion"),
        },
      };
    });
}

function peerPairRows(data: AdminOverview, t: HomeT): Intervention[] {
  return peerProgramsOf(data).flatMap((peer) => {
    const program = data.programs.find((item) => item.id === peer.programId);
    return peer.staleMatches.map((match) => ({
      id: `peer:${match.requestId}`,
      kind: HomeInterventionKind.Pair,
      title: t("peer.title", {
        days: match.waitingDays,
        mentor: match.mentorName,
        mentee: match.menteeName,
      }),
      subtitle: t("peer.subtitle", { program: match.programName }),
      owner: program?.coordinatorName ?? t("access.ownerFallback"),
      tone: InterventionTone.Red,
      label: t("critical"),
      action: t("pair.action"),
      href: coordinatorUsersHref(program),
      detail: {
        leftTitle: t("peer.leftTitle"),
        chips: [match.menteeName],
        pool: t("peer.lastMeeting", { days: match.waitingDays }),
        action: t("peer.suggestion"),
      },
    }));
  });
}

function peerReportRows(data: AdminOverview, t: HomeT): Intervention[] {
  return peerProgramsOf(data)
    .filter((peer) => peer.flaggedReports > 0)
    .map((peer) => {
      const program = data.programs.find((item) => item.id === peer.programId);
      const name = program?.name ?? "";
      return {
        id: `peer-reports:${peer.programId}`,
        kind: HomeInterventionKind.Access,
        title: t("peerReports.title", { count: peer.flaggedReports }),
        subtitle: t("peerReports.subtitle", { program: name }),
        owner: program?.coordinatorName ?? t("access.ownerFallback"),
        tone: InterventionTone.Amber,
        label: t("attention"),
        action: t("pair.action"),
        href: coordinatorUsersHref(program),
        detail: {
          leftTitle: t("peerReports.leftTitle"),
          chips: [name],
          pool: t("peerReports.pool", { count: peer.flaggedReports }),
          action: t("peerReports.suggestion"),
        },
      };
    });
}

type BottleneckGroup = [AdminBottleneck, ...AdminBottleneck[]];

/** Bottlenecks with the same title (in Turkish case rules), in the order their titles first appear. */
export function groupBottlenecks(bottlenecks: AdminBottleneck[]) {
  const groups = new Map<string, BottleneckGroup>();
  for (const item of bottlenecks) {
    const key = item.title.trim().toLocaleLowerCase("tr");
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()];
}

function bottleneckRow(
  data: AdminOverview,
  items: BottleneckGroup,
  t: HomeT,
): Intervention {
  const [first] = items;
  const programs = [
    ...new Set(
      items
        .map((item) => programForOrganization(data, item.organizationId))
        .filter((program) => program != null),
    ),
  ];
  const accepted = programs.reduce(
    (sum, program) => sum + program.acceptedMentorCount,
    0,
  );
  const orgIds = new Set(items.map((item) => item.organizationId));
  const demand = data.requests.filter((request) =>
    orgIds.has(request.organizationId),
  ).length;
  const critical = items.some(
    (item) => item.severity === BottleneckSeverity.Critical,
  );
  const pendingInvites = programs.reduce(
    (sum, program) => sum + program.pendingMentorCount,
    0,
  );
  return {
    id: first.id,
    kind: HomeInterventionKind.Bottleneck,
    title:
      items.length > 1
        ? t("bottleneck.recurring", {
            count: items.length,
            title: first.title.toLocaleLowerCase("tr"),
          })
        : first.title,
    owner: programs[0]?.coordinatorName ?? first.organizationName,
    tone: critical ? InterventionTone.Red : InterventionTone.Amber,
    label: critical ? t("critical") : t("attention"),
    action: t("review"),
    href: INTERVENTIONS_HREF,
    detail: {
      leftTitle: t("bottleneck.leftTitle"),
      chips: items.map((item) => item.organizationName),
      pool: t("bottleneck.accepted", { count: accepted }),
      demand: demand ? t("bottleneck.demand", { count: demand }) : undefined,
      poolNote:
        pendingInvites > 0
          ? t("bottleneck.pendingInvites", { count: pendingInvites })
          : undefined,
      action: t("bottleneck.suggestion"),
    },
  };
}

function accessRows(data: AdminOverview, t: HomeT): Intervention[] {
  const groups = new Map<string, ReturnType<typeof pendingMemberships>>();
  for (const item of pendingMemberships(data)) {
    groups.set(item.programName, [
      ...(groups.get(item.programName) ?? []),
      item,
    ]);
  }
  return [...groups.entries()].map(([programName, items]) => {
    const program = data.programs.find((item) => item.name === programName);
    return {
      id: `access:${programName}`,
      kind: HomeInterventionKind.Access,
      title: t("access.title", { count: items.length }),
      subtitle: t("access.subtitle", { program: programName }),
      owner: program?.coordinatorName ?? t("access.ownerFallback"),
      tone: InterventionTone.Neutral,
      label: t("waiting"),
      action: t("access.action"),
      href: MENTORS_HREF,
      detail: {
        leftTitle: t("access.leftTitle"),
        chips: items.map((item) => item.fullName),
        pool: t("access.pending", { count: items.length }),
        action: t("access.suggestion"),
      },
    };
  });
}

/**
 * The intervention list: pairs overdue a meeting (team, then peer), recurring bottlenecks, programs with mentors
 * waiting, then peer programs with reports asking for support.
 */
export function interventionRows(
  data: AdminOverview,
  t: HomeT,
  now = new Date(),
): Intervention[] {
  const bottlenecks = groupBottlenecks(data.bottlenecks).map((items) =>
    bottleneckRow(data, items, t),
  );
  return [
    ...pairRows(data, t, now),
    ...peerPairRows(data, t),
    ...bottlenecks,
    ...accessRows(data, t),
    ...peerReportRows(data, t),
  ];
}

/** Per peer match: red when stale, amber when it has no session yet but is not stale, else green. */
function peerHealth(peer: AdminPeerProgram) {
  const red = peer.stale;
  const amber = peer.unscheduledNotStale;
  return { green: Math.max(0, peer.activeMatches - red - amber), amber, red };
}

/**
 * Per team of the program: red when its mentorship is overdue a meeting, amber when blocked or unmatched, else
 * green. A peer program counts its matches instead.
 */
export function programHealth(
  program: AdminProgram,
  data: AdminOverview,
  now = new Date(),
) {
  const peer = peerProgramOf(data, program.id);
  if (peer) return peerHealth(peer);
  let green = 0;
  let amber = 0;
  let red = 0;
  for (const startup of program.startups) {
    const mentorship = activeMentorshipFor(data, startup);
    const blocked = data.bottlenecks.some(
      (item) => item.organizationId === startup.id,
    );
    if (mentorship && needsAttention(mentorship, now)) red += 1;
    else if (blocked || !mentorship) amber += 1;
    else green += 1;
  }
  return { green, amber, red };
}

/** Completed; in setup since its creation; or the week of mentoring, counted from the earliest mentorship. */
export function phaseLabel(
  program: AdminProgram,
  data: AdminOverview,
  t: HomeT,
  locale: string,
  now = new Date(),
) {
  if (program.status === ProgramStatus.Completed) return t("phaseCompleted");
  const firstMatch = peerProgramOf(data, program.id)?.firstMatchedAt;
  if (firstMatch) {
    return t("phaseMentoring", {
      weeks: Math.max(
        1,
        Math.ceil((now.getTime() - new Date(firstMatch).getTime()) / WEEK_MS),
      ),
    });
  }
  const starts = program.startups
    .map((startup) => activeMentorshipFor(data, startup)?.startDate)
    .filter((value): value is string => Boolean(value));
  if (starts.length === 0) {
    const created = new Date(program.createdAt);
    const date = created.toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
    });
    return t("phaseSetup", { date });
  }
  const earliest = starts.reduce((min, value) => (value < min ? value : min));
  const weeks = Math.max(1, Math.ceil(daysSince(earliest, now) / 7));
  return t("phaseMentoring", { weeks });
}
