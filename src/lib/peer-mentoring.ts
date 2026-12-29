import type { ComponentProps } from "react";

import type { StatusChip } from "@/components/admin/admin-ui";
import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
  type Appointment,
} from "@/interfaces/appointment";
import {
  BadgeCode,
  BadgeStatus,
  type BadgeAward,
  type PublicBadge,
} from "@/interfaces/badges";
import {
  WEEKDAY_ORDER,
  type MentorAvailabilityRule,
  type Weekday,
} from "@/interfaces/mentor";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  PeerExperienceKind,
  PeerMentorGateState,
  PeerSessionCancelCategory,
  PeerTopicLevel,
  type PeerExperienceCard,
  type PeerMentorCard,
  type PeerMentorFilter,
  type PeerMentoringRequest,
  type PeerTopicCategory,
  type PeerTopicLevels,
  type WithdrawablePeerRequest,
} from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import type { ProgramCancelledSession } from "@/interfaces/program-report";
import type { ProfileCompletionCategory } from "@/interfaces/student-profile-completion";
import { TrainingState } from "@/interfaces/training";
import { currentTime, isUpcoming } from "@/lib/appointments";
import { toTimeInput } from "@/lib/mentor-availability";
import { odtuUnitSearchText } from "@/lib/odtu-departments";
import { formatTurkishTime, toTurkishWallClock } from "@/lib/turkey-time";
import { foldTurkish, formatWeekdayDayMonth } from "@/lib/utils";
import {
  ExperienceCardProblem,
  IskurHomeMode,
  PeerBadgeProgress,
  PeerCapacityNote,
  PeerMatchNextStep,
  PeerRequestAvailability,
  PeerTakeTab,
  type ExperienceCardForm,
  type PeerTopicNames,
} from "@/types/iskur-student";

type Tone = ComponentProps<typeof StatusChip>["tone"];

/** A request that is still waiting never shares Accepted's colour. */
export const PEER_REQUEST_STATUS_TONE: Record<MentorshipRequestStatus, Tone> = {
  [MentorshipRequestStatus.Pending]: "amber",
  [MentorshipRequestStatus.MoreInfoRequested]: "blue",
  [MentorshipRequestStatus.CounterProposed]: "blue",
  [MentorshipRequestStatus.Accepted]: "green",
  [MentorshipRequestStatus.Declined]: "red",
  [MentorshipRequestStatus.Withdrawn]: "neutral",
  [MentorshipRequestStatus.Cancelled]: "neutral",
};

/** A mentee may not send a second request to a mentor while one is still open. */
export const OPEN_PEER_REQUEST_STATUSES: readonly MentorshipRequestStatus[] = [
  MentorshipRequestStatus.Pending,
  MentorshipRequestStatus.MoreInfoRequested,
  MentorshipRequestStatus.CounterProposed,
];

/** Lane I's Akran Mentoru training (video + quiz); passing it awards the badge. */
export const PEER_MENTOR_TRAINING_HREF = "/student/peer-mentoring/training";

/** `/student/peer-mentoring?as=MENTOR` opens Mentorluk Ver, so notifications can deep-link to it. */
export const PEER_MENTORING_SIDE_PARAM = "as";

/** Mentorluk Ver: where the wizard returns and the home's mentor blocks link to. */
export const PEER_MENTOR_GIVE_HREF = `/student/peer-mentoring?${PEER_MENTORING_SIDE_PARAM}=${AppointmentSide.Mentor}`;

/** `/student/peer-mentoring?tab=mine` opens Aldığım mentorluklar, so "Aldığım mentorluklara git" works from any page. */
export const PEER_TAKE_TAB_PARAM = "tab";

export const PEER_MENTORSHIPS_HREF = `/student/peer-mentoring?${PEER_TAKE_TAB_PARAM}=${PeerTakeTab.Mine}`;

export function peerTakeTab(value: string | null): PeerTakeTab {
  return value === PeerTakeTab.Mine ? PeerTakeTab.Mine : PeerTakeTab.Discover;
}

/** The backend lets the student withdraw a request until the mentor accepts or declines it. */
export function canWithdrawPeerRequest(request: {
  status: MentorshipRequestStatus;
}): boolean {
  return OPEN_PEER_REQUEST_STATUSES.includes(request.status);
}

export function peerMentoringSide(value: string | null): AppointmentSide {
  return value === AppointmentSide.Mentor
    ? AppointmentSide.Mentor
    : AppointmentSide.Mentee;
}

export const PEER_REQUEST_MESSAGE_MIN = 20;
export const PEER_REQUEST_MESSAGE_MAX = 1000;
/** The first-meeting time an open request holds; once answered, the meeting (or nothing) takes its place. */
export function heldProposedTime(
  request: Pick<PeerMentoringRequest, "status" | "proposedStartsAt">,
) {
  return OPEN_PEER_REQUEST_STATUSES.includes(request.status)
    ? request.proposedStartsAt
    : null;
}

/** The formats a student may pick for a peer request: online always, face to face only where the mentor names a place. */
export function peerRequestFormats(
  mentor: Pick<PeerMentorCard, "meetingPlace">,
): PeerMeetingFormat[] {
  return mentor.meetingPlace?.trim()
    ? [PeerMeetingFormat.Online, PeerMeetingFormat.InPerson]
    : [PeerMeetingFormat.Online];
}

/** "Çar 18 Kas · 17:00": a picked first-meeting time in Turkey time (Figma 4.3b, 4.4, 7.1). */
export function formatProposedTime(startsAt: string, locale = "tr") {
  return `${formatWeekdayDayMonth(startsAt, locale)} · ${formatTurkishTime(startsAt, locale)}`;
}

/**
 * The Mentorluk Ver side a student sees. The badge is the source of truth (MENTOR in a session cookie can lag behind
 * an award until the next sign-in check). D4 seam: a revoked or expired Akran Mentoru badge takes MENTOR away, and
 * today that also closes the mentor side for requests and mentorships the student already has; when D4 is decided,
 * this is the one rule to change (with PeerMentoringService.requirePeerMentor on the backend).
 */
export function peerMentorGateState({
  holdsMentor,
  iskurParticipant,
  canTakeTraining,
  gateAward,
}: {
  holdsMentor: boolean;
  iskurParticipant: boolean;
  /** The student's program has a training they may take, so they may become a peer mentor there. */
  canTakeTraining: boolean;
  gateAward: Pick<BadgeAward, "status"> | null;
}): PeerMentorGateState {
  if (holdsMentor || gateAward?.status === BadgeStatus.Active) {
    return PeerMentorGateState.Earned;
  }
  if (gateAward) return PeerMentorGateState.Revoked;
  if (iskurParticipant || canTakeTraining) return PeerMentorGateState.NoBadge;
  return PeerMentorGateState.Hidden;
}

/**
 * An İŞKUR intern works before the Akran Mentoru badge, which is optional and comes any time: until it does, their
 * screens say "Rozet bekleniyor". Nothing while the gate is still loading, and not for a badge that was taken back.
 */
export function iskurBadgePending(gate: {
  state: PeerMentorGateState;
  isLoading: boolean;
}): boolean {
  // Hidden too: callers ask only about interns (the team reveal answered), and an intern without the badge is pending
  // even while the gate has no training to point at yet.
  return (
    !gate.isLoading &&
    (gate.state === PeerMentorGateState.NoBadge ||
      gate.state === PeerMentorGateState.Hidden)
  );
}

/** Where a student without the badge stands, from their training's state. */
export function peerBadgeProgress(
  state: TrainingState | undefined,
): PeerBadgeProgress {
  if (state === TrainingState.PrismPending) return PeerBadgeProgress.Pending;
  if (state === TrainingState.PrismRetake) return PeerBadgeProgress.Retake;
  return PeerBadgeProgress.Todo;
}

/** The newest Akran Mentoru award among the student's badges, whatever its status. */
export function latestGateAward<
  T extends Pick<BadgeAward, "code" | "awardedAt">,
>(awards: readonly T[]): T | null {
  return (
    [...awards]
      .filter((award) => award.code === BadgeCode.PeerMentor)
      .sort((left, right) =>
        right.awardedAt.localeCompare(left.awardedAt),
      )[0] ?? null
  );
}

/** The mentor's categories the student also picked as interests, in the mentor's order ("Neden önerildi?"). */
export function sharedInterests(
  mentorCategories: readonly PeerTopicCategory[],
  interests: readonly PeerTopicCategory[],
) {
  return mentorCategories.filter((category) => interests.includes(category));
}

export type PeerMentorCapacity = {
  used: number;
  capacity: number | null;
  /** `used` held at the capacity, for the bar (a lowered capacity can leave more mentees than places). */
  filled: number;
  /** Bar fill, 0–100; only a full capacity shows 100. */
  percent: number;
  note: PeerCapacityNote;
};

/**
 * The "Kapasiten" card: accepted mentees against the mentor's capacity. No capacity (null, or a non-positive value the
 * backend should never send) means no limit.
 */
export function peerMentorCapacity(
  mentees: number,
  capacity: number | null,
): PeerMentorCapacity {
  if (capacity === null || capacity <= 0) {
    return {
      used: mentees,
      capacity: null,
      filled: mentees,
      percent: 0,
      note: PeerCapacityNote.Unset,
    };
  }
  const filled = Math.min(mentees, capacity);
  const note =
    mentees >= capacity
      ? PeerCapacityNote.Full
      : mentees + 1 === capacity
        ? PeerCapacityNote.LastPlace
        : PeerCapacityNote.Open;
  return {
    used: mentees,
    capacity,
    filled,
    percent: Math.floor((filled / capacity) * 100),
    note,
  };
}

/** The wizard that creates or edits the peer mentor's profile. */
export const PEER_MENTOR_WIZARD_HREF = "/student/peer-mentoring/profile";

/** The backend's limits on a peer mentor's mentee capacity. */
export const PEER_CAPACITY_MIN = 1;
export const PEER_CAPACITY_MAX = 50;

/** The backend's limits on the peer-mentor profile's texts. */
export const PEER_HELP_WITH_MIN = 20;
export const PEER_HELP_WITH_MAX = 2000;
export const PEER_PROFILE_TEXT_MAX = 2000;
export const PEER_ERASMUS_MAX = 500;
/** The backend keeps a face-to-face place of up to 200 characters. */
export const PEER_MEETING_PLACE_MAX = 200;

/** The backend's limit on how many sub-topics a peer mentor offers (the catalogue has more). */
export const PEER_SUBTOPICS_MAX = 20;

export type WeeklyHours = { dayOfWeek: Weekday; start: string; end: string };

/** Days that share the same hours, together ("Salı, Perşembe"), in week order of their first day. */
export function hoursByDays(hours: readonly WeeklyHours[]) {
  const byDay = new Map<Weekday, { start: string; end: string }[]>();
  for (const { dayOfWeek, start, end } of hours) {
    byDay.set(dayOfWeek, [...(byDay.get(dayOfWeek) ?? []), { start, end }]);
  }
  const groups = new Map<
    string,
    { days: Weekday[]; ranges: { start: string; end: string }[] }
  >();
  for (const [day, ranges] of byDay) {
    const key = ranges.map(({ start, end }) => `${start}-${end}`).join(",");
    const group = groups.get(key);
    if (group) group.days.push(day);
    else groups.set(key, { days: [day], ranges });
  }
  return [...groups.values()];
}

/** The weekly ranges in week order, earliest first within a day, as HH:mm ("Salı 18:00 – 20:00" in the preview). */
export function weeklyHours(
  rules: readonly Pick<
    MentorAvailabilityRule,
    "dayOfWeek" | "startTime" | "endTime"
  >[],
): WeeklyHours[] {
  return rules
    .map((rule) => ({
      dayOfWeek: rule.dayOfWeek,
      start: toTimeInput(rule.startTime),
      end: toTimeInput(rule.endTime),
    }))
    .sort(
      (left, right) =>
        WEEKDAY_ORDER.indexOf(left.dayOfWeek) -
          WEEKDAY_ORDER.indexOf(right.dayOfWeek) ||
        left.start.localeCompare(right.start),
    );
}

type Subtopic = ProfileCompletionCategory["subtopics"][number];

/** Each chosen category with its sub-topics marked as picked, and how many are ("3 alt konu seçildi"). */
export function subtopicGroupsWithCounts(
  groups: readonly ProfileCompletionCategory[],
  selected: readonly string[],
) {
  return groups.map((group) => {
    const subtopics = group.subtopics.map((sub) => ({
      ...sub,
      checked: selected.includes(sub.id),
    }));
    return {
      id: group.id,
      subtopics,
      selectedCount: subtopics.filter((sub) => sub.checked).length,
    };
  });
}

/** The picked sub-topics in catalogue order, with their labels' keys; ids the catalogue no longer has are left out. */
export function chosenSubtopics(
  catalogue: readonly ProfileCompletionCategory[],
  selected: readonly string[],
): Subtopic[] {
  return catalogue.flatMap((group) =>
    group.subtopics.filter((sub) => selected.includes(sub.id)),
  );
}

/** How many mentors "Sana önerilenler" shows. */
export const RECOMMENDED_PEER_MENTOR_COUNT = 3;

/**
 * Keşfet: the mentors with a "Neden önerildi?" reason who share most interests with the student, then those free this
 * week, are recommended; ties keep the backend's order. Everyone else is listed under "Tüm mentorlar". While the
 * student filters, everything is a search result.
 */
export function splitRecommended<
  T extends { mentorId: string; availableThisWeek: boolean },
>(
  mentors: readonly T[],
  hasReason: (mentor: T) => boolean,
  sharedCount: (mentor: T) => number,
  filtered: boolean,
): { recommended: T[]; others: T[] } {
  if (filtered) return { recommended: [], others: [...mentors] };
  const recommended = mentors
    .filter(hasReason)
    .toSorted(
      (left, right) =>
        sharedCount(right) - sharedCount(left) ||
        Number(right.availableThisWeek) - Number(left.availableThisWeek),
    )
    .slice(0, RECOMMENDED_PEER_MENTOR_COUNT);
  const picked = new Set(recommended.map((mentor) => mentor.mentorId));
  return {
    recommended,
    others: mentors.filter((mentor) => !picked.has(mentor.mentorId)),
  };
}

/**
 * Keşfet's search: the mentor's name, department or help text, or the name of a topic on their card or of one of its
 * sub-topics, in either language. A sub-topic of a topic the program turned off is not searched.
 */
export function matchesPeerSearch(
  mentor: Pick<
    PeerMentorCard,
    "fullName" | "department" | "helpWith" | "categories" | "subTopics"
  >,
  query: string,
  names: PeerTopicNames,
  catalogue: readonly ProfileCompletionCategory[],
) {
  const needle = foldTurkish(query.trim());
  if (!needle) return true;
  const shownSubTopics = catalogue
    .filter((item) => mentor.categories.includes(item.id))
    .flatMap((item) => item.subtopics.map((sub) => sub.id))
    .filter((id) => mentor.subTopics.includes(id));
  return [
    mentor.fullName,
    odtuUnitSearchText(mentor.department),
    mentor.helpWith,
    ...[...mentor.categories, ...shownSubTopics].flatMap(
      (id) => names[id] ?? [],
    ),
  ].some((text) => foldTurkish(text).includes(needle));
}

/** Whether a listed mentor's "Akran Mentoru" badge (the training, done and verified) shows on their profile. */
export function hasPeerMentorBadge(badges: readonly PublicBadge[]) {
  return badges.some((badge) => badge.code === BadgeCode.PeerMentor);
}

/** A request that ended without a mentorship, or a mentorship that was ended; Mentorluklarım offers "Başka Mentor Bul" on it. */
export const CLOSED_PEER_REQUEST_STATUSES: readonly MentorshipRequestStatus[] =
  [
    MentorshipRequestStatus.Declined,
    MentorshipRequestStatus.Withdrawn,
    MentorshipRequestStatus.Cancelled,
  ];

/** Mentorluklarım: accepted requests are the active mentorships; the rest are "Taleplerim". */
export function splitPeerRequests<
  T extends { status: MentorshipRequestStatus },
>(requests: readonly T[]): { active: T[]; others: T[] } {
  return {
    active: requests.filter(
      (request) => request.status === MentorshipRequestStatus.Accepted,
    ),
    others: requests.filter(
      (request) => request.status !== MentorshipRequestStatus.Accepted,
    ),
  };
}

/**
 * Whether the student can ask this mentor now. A running mentorship comes first, then an open request (the student
 * already asked, full or not), then a program whose requests are not open yet, then a mentor who paused new requests,
 * then a full capacity.
 */
export function peerRequestAvailability(
  hasOpenRequest: boolean,
  mentor: Pick<PeerMentorCard, "capacityFull" | "acceptingRequests">,
  isMentoring = false,
  programOpen = true,
): PeerRequestAvailability {
  if (isMentoring) return PeerRequestAvailability.Mentoring;
  if (hasOpenRequest) return PeerRequestAvailability.Requested;
  if (!programOpen) return PeerRequestAvailability.Closed;
  if (!mentor.acceptingRequests) return PeerRequestAvailability.Paused;
  if (mentor.capacityFull) return PeerRequestAvailability.Full;
  return PeerRequestAvailability.Open;
}

/**
 * A match books many sessions over time but one ahead at a time: with one upcoming, or a time proposed and waiting,
 * the student goes to it; otherwise they book the next one.
 */
export function peerMatchNextStep(
  hasUpcomingSession: boolean,
  hasPendingProposal: boolean,
  sessionsLoading: boolean,
): PeerMatchNextStep {
  if (hasUpcomingSession) return PeerMatchNextStep.SeeAppointment;
  if (hasPendingProposal) return PeerMatchNextStep.SeeProposal;
  if (sessionsLoading) return PeerMatchNextStep.Waiting;
  return PeerMatchNextStep.Book;
}

/** Catalogue sub-topic ids are short; a longer one cannot match any, so it is not sent. */
export const PEER_SUB_TOPIC_MAX = 64;

/** The directory's query: blank text and a sub-topic no catalogue id can be are left out, as is "any week". */
export function peerMentorSearchParams(filter: PeerMentorFilter) {
  const q = filter.query.trim();
  const subTopic = filter.subTopic?.trim();
  return {
    category: filter.category ?? undefined,
    q: q || undefined,
    subTopic:
      subTopic && subTopic.length <= PEER_SUB_TOPIC_MAX ? subTopic : undefined,
    availableThisWeek: filter.availableThisWeek ? true : undefined,
  };
}

/** A peer mentor's profile page on the Mentorluk Al side. */
export function peerMentorProfileHref(mentorId: string) {
  return `/student/peer-mentoring/mentors/${encodeURIComponent(mentorId)}`;
}

/**
 * The categories Keşfet offers as filters: a category no mentor offers would only lead to an empty list, so it is
 * left out once the counts are known. The chosen one stays, so the student can always see and clear it.
 */
export function filterableCategories(
  categories: readonly PeerTopicCategory[],
  countOf: (category: PeerTopicCategory) => number | undefined,
  selected: PeerTopicCategory | null,
): PeerTopicCategory[] {
  return categories.filter(
    (category) => category === selected || countOf(category) !== 0,
  );
}

type CatalogueSubTopic = ProfileCompletionCategory["subtopics"][number];

/** The sub-topics a filter can offer: the chosen category's; none until a category is chosen. */
export function subTopicOptions(
  catalogue: readonly ProfileCompletionCategory[],
  category: PeerTopicCategory | null,
): CatalogueSubTopic[] {
  return catalogue.find((item) => item.id === category)?.subtopics ?? [];
}

/** Each sub-topic id the mentor offers, with its catalogue entry when there is one (older free text has none). */
export function offeredSubTopics(
  catalogue: readonly ProfileCompletionCategory[],
  ids: readonly string[],
): { id: string; entry: CatalogueSubTopic | null }[] {
  const byId = new Map(
    catalogue.flatMap((item) => item.subtopics).map((sub) => [sub.id, sub]),
  );
  return ids.map((id) => ({ id, entry: byId.get(id) ?? null }));
}

const MONTH_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

export type MonthKey = (typeof MONTH_KEYS)[number];

/** The day and month a mentorship began, for "3 Kasım'dan beri": Turkish picks the suffix by month. */
export function mentorshipSince(
  acceptedAt: string,
): { day: number; month: MonthKey } | null {
  const date = toTurkishWallClock(acceptedAt);
  const month = MONTH_KEYS[date.getMonth()];
  return month ? { day: date.getDate(), month } : null;
}

/** Each level's name under `iaIskur.wizard.level`. */
export const PEER_LEVEL_KEY = {
  [PeerTopicLevel.Basic]: "basic",
  [PeerTopicLevel.Intermediate]: "intermediate",
  [PeerTopicLevel.Advanced]: "advanced",
} as const satisfies Record<PeerTopicLevel, string>;

/** A month as the backend takes it ("2025-07"). */
export const YEAR_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The backend's limits on an experience card. */
export const PEER_EXPERIENCE_CARDS_MAX = 10;
export const PEER_EXPERIENCE_TITLE_MAX = 200;
export const PEER_EXPERIENCE_SUMMARY_MAX = 300;

export const EMPTY_EXPERIENCE_FORM: ExperienceCardForm = {
  title: "",
  organization: "",
  startedOn: "",
  endedOn: "",
  summary: "",
};

/** The first thing stopping the card from being saved; the design asks for a title, an organisation and a start. */
export function experienceCardProblem(
  form: ExperienceCardForm,
): ExperienceCardProblem | null {
  if (!form.title.trim()) return ExperienceCardProblem.Title;
  if (!form.organization.trim()) return ExperienceCardProblem.Organization;
  if (!form.startedOn) return ExperienceCardProblem.Start;
  if (
    !YEAR_MONTH.test(form.startedOn) ||
    (form.endedOn && !YEAR_MONTH.test(form.endedOn))
  ) {
    return ExperienceCardProblem.Month;
  }
  // "yyyy-MM" strings compare in date order.
  if (form.endedOn && form.endedOn < form.startedOn) {
    return ExperienceCardProblem.EndBeforeStart;
  }
  return null;
}

export function toExperienceCard(form: ExperienceCardForm): PeerExperienceCard {
  return {
    kind: PeerExperienceKind.Other,
    title: form.title.trim(),
    organization: form.organization.trim() || null,
    startedOn: form.startedOn,
    endedOn: form.endedOn || null,
    summary: form.summary.trim() || null,
  };
}

export function toExperienceForm(card: PeerExperienceCard): ExperienceCardForm {
  return {
    title: card.title,
    organization: card.organization ?? "",
    startedOn: card.startedOn ?? "",
    endedOn: card.endedOn ?? "",
    summary: card.summary ?? "",
  };
}

/** "Temmuz 2025" from "2025-07", read the same in every time zone. */
export function formatYearMonth(value: string, locale: string) {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** The chosen categories' levels only: a level outlives neither its category nor a deselection. */
export function levelsFor(
  levels: PeerTopicLevels,
  chosen: readonly PeerTopicCategory[],
): PeerTopicLevels {
  return Object.fromEntries(
    chosen.flatMap((category) => {
      const level = levels[category];
      return level ? [[category, level]] : [];
    }),
  );
}

/** The field a problem is about, so the form can mark it. */
export function experienceProblemField(
  problem: ExperienceCardProblem,
  form: ExperienceCardForm,
): keyof ExperienceCardForm {
  switch (problem) {
    case ExperienceCardProblem.Title:
      return "title";
    case ExperienceCardProblem.Organization:
      return "organization";
    case ExperienceCardProblem.Start:
      return "startedOn";
    case ExperienceCardProblem.Month:
      return YEAR_MONTH.test(form.startedOn) ? "endedOn" : "startedOn";
    case ExperienceCardProblem.EndBeforeStart:
      return "endedOn";
  }
}

/**
 * A peer request the student sent that still holds its picked time: Randevularım lists it at that time until the
 * mentor answers, the student withdraws it, or the hold runs out (Figma 3.6). It is a request, not a meeting.
 */
export function isPeerRequestAppointment(
  appointment: Pick<
    Appointment,
    "id" | "requestId" | "kind" | "side" | "status"
  >,
) {
  return (
    appointment.kind === AppointmentKind.PeerMentoring &&
    appointment.status === AppointmentStatus.Pending &&
    appointment.side === AppointmentSide.Mentee &&
    // The backend lists it under the request's own id; a meeting has its own.
    appointment.id === appointment.requestId
  );
}

/** The backend keeps up to this many characters of the reason given for ending a mentoring or cancelling a session. */
export const PEER_CANCEL_REASON_MAX = 500;

/** The reasons a student picks from when cancelling one session, in the order the dialog lists them. */
export const PEER_SESSION_CANCEL_CATEGORIES = [
  PeerSessionCancelCategory.ExamOrClass,
  PeerSessionCancelCategory.Personal,
  PeerSessionCancelCategory.MentorUnavailable,
  PeerSessionCancelCategory.Other,
] as const;

export type SelectablePeerSessionCancelCategory =
  (typeof PEER_SESSION_CANCEL_CATEGORIES)[number];

/** A cancel closer to the start than this is recorded as a late cancel; the backend decides for good. */
const LATE_CANCEL_MS = 24 * 60 * 60 * 1000;

/** Whether a cancelled session in the staff report counts as late: only one whose cancel was recorded. */
export function isRecordedLateCancel(
  session: Pick<ProgramCancelledSession, "cancelledAt" | "late">,
) {
  return session.cancelledAt !== null && session.late;
}

/** Whether cancelling now, a session starting at {@link startsAt}, would be a late cancel. */
export function isLatePeerCancel(startsAt: string, now: Date) {
  return Date.parse(startsAt) - now.getTime() < LATE_CANCEL_MS;
}

/**
 * "Randevuyu iptal et" on a booked peer session that has not started; either student may. The backend checks again,
 * so a session that started in the meantime is refused there.
 */
export function canCancelPeerSession(
  appointment: Pick<
    Appointment,
    "id" | "requestId" | "kind" | "status" | "startsAt"
  >,
  now: Date,
) {
  return (
    appointment.kind === AppointmentKind.PeerMentoring &&
    appointment.status === AppointmentStatus.Confirmed &&
    appointment.requestId !== null &&
    // A request row carries the request's own id (see isPeerRequestAppointment); a session has its own.
    appointment.id !== appointment.requestId &&
    Date.parse(appointment.startsAt) > now.getTime()
  );
}

/** "Talebi geri çek" on a Randevularım request row, while its time is still ahead (a passed one is in Geçmiş). */
export function canWithdrawPeerRequestAppointment(
  appointment: Pick<
    Appointment,
    | "id"
    | "requestId"
    | "kind"
    | "side"
    | "status"
    | "startsAt"
    | "endsAt"
    | "alternative"
  >,
  now: Date,
) {
  return isPeerRequestAppointment(appointment) && isUpcoming(appointment, now);
}

/** The request behind a Randevularım row, as withdrawing it needs it. */
export function withdrawablePeerRequest(
  appointment: Pick<Appointment, "id" | "counterpart">,
): WithdrawablePeerRequest {
  return {
    // A request row's id is the request's (see isPeerRequestAppointment).
    id: appointment.id,
    mentor: { fullName: appointment.counterpart.fullName },
  };
}

/**
 * Each peer request's next meeting: the earliest one still to come (not refused, called off or over). A cancelled or
 * past meeting is never "Sıradaki görüşme", and a request's held time is not a meeting yet. A meeting with another
 * time proposed counts at that time, as Randevularım sorts it.
 */
export function nextSessionsByRequest<
  T extends Pick<
    Appointment,
    | "id"
    | "kind"
    | "side"
    | "requestId"
    | "status"
    | "startsAt"
    | "endsAt"
    | "alternative"
  >,
>(appointments: readonly T[], now: Date): Map<string, T> {
  const next = new Map<string, T>();
  for (const item of appointments) {
    if (
      !item.requestId ||
      isPeerRequestAppointment(item) ||
      !isUpcoming(item, now)
    )
      continue;
    const current = next.get(item.requestId);
    if (
      !current ||
      Date.parse(currentTime(item).startsAt) <
        Date.parse(currentTime(current).startsAt)
    ) {
      next.set(item.requestId, item);
    }
  }
  return next;
}

/** Which İŞKUR blocks the home shows; a session that lags behind a new badge waits like a missing profile. */
export function iskurHomeMode(
  gate: PeerMentorGateState,
  hasProfile: boolean,
): IskurHomeMode {
  if (gate === PeerMentorGateState.NoBadge) return IskurHomeMode.Training;
  if (gate !== PeerMentorGateState.Earned) return IskurHomeMode.None;
  return hasProfile ? IskurHomeMode.Mentor : IskurHomeMode.CreateProfile;
}
