"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";

import { useMyMeetingProposalsQuery } from "@/hooks/use-meeting-proposals";
import { usePeerRequestSessions } from "@/hooks/use-peer-session-booking";
import { STUDENT_APPOINTMENTS_QUERY_KEY } from "@/hooks/use-student-appointments";
import {
  PROFILE_COMPLETION_CATEGORIES_QUERY_KEY,
  PROFILE_COMPLETION_QUERY_KEY,
} from "@/hooks/use-student-profile-completion";
import { AppointmentSide } from "@/interfaces/appointment";
import {
  PeerTopicLevel,
  type CreatePeerMentoringRequestInput,
  type PeerMentorCard,
  type PeerMentoringRequest,
  type PeerMentorMatch,
  type PeerTopicCategory,
  type WithdrawablePeerRequest,
} from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { ToastTone } from "@/interfaces/toast";
import { PROFILE_COMPLETION_CATEGORIES } from "@/lib/client/fixtures/student-profile-completion";
import { withdrawMentorRequest } from "@/lib/client/mentor-requests";
import {
  createPeerMentoringRequest,
  getPeerMentor,
  getPeerMentorCounts,
  getPeerMentoringRequests,
  getPeerMentors,
  getPeerMentorSlots,
  getPeerRequestWindow,
} from "@/lib/client/peer-mentoring";
import {
  getProfileCompletionCategories,
  getStudentProfileCompletion,
} from "@/lib/client/student-profile-completion";
import { pendingPeerProposals } from "@/lib/meeting-proposals";
import {
  canWithdrawPeerRequest,
  chosenSubtopics,
  CLOSED_PEER_REQUEST_STATUSES,
  filterableCategories,
  hasPeerMentorBadge,
  matchesPeerSearch,
  offeredSubTopics,
  OPEN_PEER_REQUEST_STATUSES,
  PEER_LEVEL_KEY,
  PEER_MENTORING_SIDE_PARAM,
  PEER_REQUEST_MESSAGE_MAX,
  PEER_REQUEST_MESSAGE_MIN,
  PEER_TAKE_TAB_PARAM,
  peerMatchNextStep,
  peerMentoringSide,
  peerRequestAvailability,
  peerRequestFormats,
  peerTakeTab,
  sharedInterests,
  splitPeerRequests,
  splitRecommended,
  subTopicOptions,
  weeklyHours,
} from "@/lib/peer-mentoring";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import {
  PeerRequestAvailability,
  PeerTakeTab,
  type PeerMatchAnswers,
  type PeerTopicNames,
} from "@/types/iskur-student";

export const PEER_MENTORS_QUERY_KEY = ["peer-mentors"] as const;
export const PEER_MENTOR_QUERY_KEY = ["peer-mentor"] as const;
/** A mentor's free times for a request; a sent or withdrawn request holds or frees one. */
export const PEER_MENTOR_SLOTS_QUERY_KEY = ["peer-mentor-slots"] as const;
export const PEER_MENTOR_COUNTS_QUERY_KEY = ["peer-mentor-counts"] as const;
export const PEER_MENTORING_REQUESTS_QUERY_KEY = [
  "peer-mentoring",
  "requests",
] as const;

export const PEER_REQUEST_WINDOW_QUERY_KEY = [
  "peer-mentoring",
  "request-window",
] as const;

/** One query parameter of this page: read it, or replace it (null drops it) without scrolling. */
function useQueryParam(name: string) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const replace = (value: string | null) => {
    const query = new URLSearchParams(params.toString());
    if (value === null) {
      query.delete(name);
    } else {
      query.set(name, value);
    }
    const search = query.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, {
      scroll: false,
    });
  };
  return { value: params.get(name), replace };
}

/** Mentorluk Al | Mentorluk Ver, kept in the URL so a link can open either side. */
export function usePeerMentoringSide() {
  const param = useQueryParam(PEER_MENTORING_SIDE_PARAM);
  return {
    side: peerMentoringSide(param.value),
    setSide: (next: AppointmentSide) =>
      param.replace(next === AppointmentSide.Mentor ? next : null),
  };
}

export function usePeerMentoringRequests() {
  return useQuery({
    queryKey: PEER_MENTORING_REQUESTS_QUERY_KEY,
    queryFn: getPeerMentoringRequests,
  });
}

/** Open unless the backend says otherwise: it refuses a request to a closed program anyway. */
export function usePeerRequestsClosed() {
  const requestWindow = useQuery({
    queryKey: PEER_REQUEST_WINDOW_QUERY_KEY,
    queryFn: getPeerRequestWindow,
  });
  return requestWindow.data?.open === false;
}

/**
 * What every peer-mentor card needs besides the mentor: the "Neden önerildi?" lines (the student's matching interests
 * first, then the backend's reasons) and whether a request can be sent now.
 */
function usePeerMentorContext() {
  const t = useTranslations("iaIskur.take.discover");
  const tTopic = useTranslations("peerTopics");
  // The student's saved interests; the same query as the profile screens.
  const profile = useQuery({
    queryKey: PROFILE_COMPLETION_QUERY_KEY,
    queryFn: getStudentProfileCompletion,
  });
  const interests = profile.data?.topics ?? [];
  const requests = usePeerMentoringRequests();
  const requestsClosed = usePeerRequestsClosed();
  const openRequestMentorIds = useMemo(
    () =>
      new Set(
        (requests.data ?? [])
          .filter((request) =>
            OPEN_PEER_REQUEST_STATUSES.includes(request.status),
          )
          .map((request) => request.mentor.userId),
      ),
    [requests.data],
  );
  const activeByMentor = useMemo(
    () =>
      new Map(
        splitPeerRequests(requests.data ?? []).active.map((request) => [
          request.mentor.userId,
          request,
        ]),
      ),
    [requests.data],
  );
  return {
    /** How many of the student's interests the mentor covers. */
    sharedCountOf: (mentor: PeerMentorCard) =>
      sharedInterests(mentor.categories, interests).length,
    reasonsOf: (mentor: PeerMentorCard) => {
      const shared = sharedInterests(mentor.categories, interests);
      return [
        ...(shared.length > 0
          ? [
              t("whyInterests", {
                topics: shared.map((topic) => tTopic(topic)).join(", "),
              }),
            ]
          : []),
        ...mentor.recommendationReasons,
      ];
    },
    availabilityOf: (mentor: PeerMentorCard) =>
      peerRequestAvailability(
        openRequestMentorIds.has(mentor.mentorId),
        mentor,
        activeByMentor.has(mentor.mentorId),
        !requestsClosed,
      ),
    /** The program's requests are not open yet: the mentors can be read, but nobody can be asked. */
    requestsClosed,
    /** The student's running mentorship with this mentor (an accepted request), if any. */
    matchWith: (mentorId: string) => activeByMentor.get(mentorId) ?? null,
  };
}

/** The catalogue names of sub-topic ids; an id the catalogue no longer has is left out. */
function useSubTopicNames() {
  const tSubTopic = useTranslations("studentProfileCompletion.subtopics");
  return (ids: readonly string[]) =>
    chosenSubtopics(PROFILE_COMPLETION_CATEGORIES, ids)
      .map((sub) => tSubTopic(sub.labelKey))
      .join(", ");
}

/** "Neden önerildi" after "Bana uygun mentoru bul": the facts the list is ordered by, in that order. */
export function usePeerMatchReasons() {
  const t = useTranslations("iaIskur.take.match.reasons");
  const tTopic = useTranslations("peerTopics");
  const tLevel = useTranslations("iaIskur.wizard.level");
  const namesOf = useSubTopicNames();
  return (answers: PeerMatchAnswers, match: PeerMentorMatch): string[] => {
    const names = namesOf(match.subTopics);
    return [
      names
        ? t("subTopics", { topics: names })
        : t("topic", { topic: tTopic(answers.topic) }),
      // A basic level is no reason to suggest someone.
      ...(match.level && match.level !== PeerTopicLevel.Basic
        ? [t("level", { level: tLevel(PEER_LEVEL_KEY[match.level]) })]
        : []),
      ...match.mentor.recommendationReasons,
    ];
  };
}

/** Keşfet: the active categories with their mentor counts, the recommended mentors, and the filtered list. */
export function usePeerMentorDirectory(topicNames: PeerTopicNames) {
  const [category, setCategoryState] = useState<PeerTopicCategory | null>(null);
  const [subTopic, setSubTopic] = useState<string | null>(null);
  const [availableThisWeek, setAvailableThisWeek] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim());
  const filters = { category, subTopic, availableThisWeek };
  const mentors = useQuery({
    queryKey: [...PEER_MENTORS_QUERY_KEY, filters],
    // The text is searched here: only the web knows the topics' names.
    queryFn: () => getPeerMentors({ ...filters, query: "" }),
  });
  const catalogue = useQuery({
    queryKey: PROFILE_COMPLETION_CATEGORIES_QUERY_KEY,
    queryFn: getProfileCompletionCategories,
  });
  const counts = useQuery({
    queryKey: PEER_MENTOR_COUNTS_QUERY_KEY,
    queryFn: getPeerMentorCounts,
  });
  const context = usePeerMentorContext();
  const filtered =
    category != null ||
    deferredQuery !== "" ||
    subTopic != null ||
    availableThisWeek;
  const listed = mentors.data?.filter((mentor) =>
    matchesPeerSearch(mentor, deferredQuery, topicNames, catalogue.data ?? []),
  );
  const split = splitRecommended(
    listed ?? [],
    (mentor) => context.reasonsOf(mentor).length > 0,
    context.sharedCountOf,
    filtered,
  );

  /** Each category has its own sub-topics, so another one's no longer applies. */
  const setCategory = (next: PeerTopicCategory | null) => {
    setCategoryState(next);
    setSubTopic(null);
  };

  /** How many mentors offer the category; undefined until the counts load. */
  const countOf = (item: PeerTopicCategory) =>
    counts.data?.find((count) => count.category === item)?.mentorCount;

  return {
    category,
    setCategory,
    /** The program's active categories that some mentor offers (all of them until the counts load). */
    categories: filterableCategories(
      (catalogue.data ?? []).map((item) => item.id),
      countOf,
      category,
    ),
    noActiveCategories: catalogue.isSuccess && catalogue.data.length === 0,
    subTopic,
    setSubTopic,
    subTopicOptions: subTopicOptions(catalogue.data ?? [], category),
    availableThisWeek,
    toggleAvailableThisWeek: () => setAvailableThisWeek((current) => !current),
    query,
    setQuery,
    clear: () => {
      setCategory(null);
      setAvailableThisWeek(false);
      setQuery("");
    },
    /** Something is chosen or typed, so there is something to clear. */
    clearable: filtered || query !== "",
    mentors,
    listed,
    filtered,
    recommended: split.recommended,
    others: split.others,
    ...context,
  };
}

/**
 * One peer mentor's profile page; null when the student's directory doesn't list them. Opened from "Bana uygun mentoru
 * bul", it gives the same reasons as the results.
 */
export function usePeerMentor(
  mentorId: string,
  answers: PeerMatchAnswers | null = null,
) {
  const detail = useQuery({
    queryKey: [...PEER_MENTOR_QUERY_KEY, mentorId],
    queryFn: () => getPeerMentor(mentorId),
  });
  const catalogue = useQuery({
    queryKey: PROFILE_COMPLETION_CATEGORIES_QUERY_KEY,
    queryFn: getProfileCompletionCategories,
  });
  const context = usePeerMentorContext();
  const matchReasonsOf = usePeerMatchReasons();
  const match = context.matchWith(mentorId);
  const next = usePeerMatchNextSteps(match !== null);
  const [requesting, setRequesting] = useState(false);
  const [bookingFor, setBookingFor] = useState<string | null>(null);
  const mentor = detail.data ?? null;
  const availability = mentor ? context.availabilityOf(mentor) : null;
  return {
    requesting,
    openRequest: () => setRequesting(true),
    closeRequest: () => setRequesting(false),
    /** The running mentorship with this mentor: "Randevu al" books its next session from the profile. */
    match,
    nextStep: match ? next.stepOf(match.id) : null,
    /** The "Randevu al" dialog for the match is open. */
    booking: match !== null && bookingFor === match.id,
    openBooking: () => setBookingFor(match?.id ?? null),
    closeBooking: () => setBookingFor(null),
    isLoading: detail.isLoading,
    error: detail.error,
    mentor,
    /** The mentor's sub-topics with their catalogue labels where known. */
    subTopics: mentor
      ? offeredSubTopics(catalogue.data ?? [], mentor.subTopics)
      : [],
    weeklyHours: mentor ? weeklyHours(mentor.weeklyHours) : [],
    reasons: !mentor
      ? []
      : answers && mentor.categories.includes(answers.topic)
        ? matchReasonsOf(answers, {
            mentor,
            subTopics: answers.subTopics.filter((id) =>
              mentor.subTopics.includes(id),
            ),
            level: mentor.levels[answers.topic] ?? null,
          })
        : context.reasonsOf(mentor),
    badgeVerified: mentor ? hasPeerMentorBadge(mentor.badges) : false,
    availability,
    /** The mentor takes nobody now; a request of the student's own is said on the button instead. */
    closedReason:
      availability === PeerRequestAvailability.Full ||
      availability === PeerRequestAvailability.Paused
        ? availability
        : undefined,
  };
}

/**
 * Which Mentorluk Al tab is open; Keşfet first. In the URL, so "Aldığım mentorluklara git" can open the other one.
 * "Başka mentor bul" opens a fresh Keşfet (no filters left from an earlier search) with the search box focused.
 */
export function usePeerTakeTab() {
  const param = useQueryParam(PEER_TAKE_TAB_PARAM);
  const [discoverRun, setDiscoverRun] = useState(0);
  const [focusSearch, setFocusSearch] = useState(false);
  const tab = peerTakeTab(param.value);
  const setTab = (next: PeerTakeTab) =>
    param.replace(next === PeerTakeTab.Mine ? next : null);
  return {
    tab,
    setTab,
    /** Keşfet's key: a new value remounts it, which clears its filters. */
    discoverKey: String(discoverRun),
    findAnother: () => {
      setDiscoverRun((run) => run + 1);
      setFocusSearch(true);
      setTab(PeerTakeTab.Discover);
    },
    /** Focus waits for the panel to show: the tab follows the URL, which changes a moment later. */
    focusSearch: focusSearch && tab === PeerTakeTab.Discover,
    searchFocused: () => setFocusSearch(false),
  };
}

/** Aldığım mentorluklar's tab count: every request the student sent; undefined until they load. */
export function usePeerMentorshipCount() {
  return usePeerMentoringRequests().data?.length;
}

/**
 * The mentor's places and free slots change with every request sent or withdrawn, and so does Randevularım, which
 * lists a sent request at its held time.
 */
function invalidatePeerRequests(queryClient: QueryClient) {
  return Promise.all(
    [
      PEER_MENTORING_REQUESTS_QUERY_KEY,
      PEER_MENTOR_QUERY_KEY,
      PEER_MENTORS_QUERY_KEY,
      PEER_MENTOR_SLOTS_QUERY_KEY,
      STUDENT_APPOINTMENTS_QUERY_KEY,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

/** "Talebi geri çek" on an unanswered request, behind a confirmation. */
export function usePeerRequestWithdrawal() {
  const t = useTranslations("iaIskur.take.withdraw");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<WithdrawablePeerRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const withdraw = useMutation({
    mutationFn: (id: string) => withdrawMentorRequest(id),
    onSuccess: () => invalidatePeerRequests(queryClient),
  });

  const close = () => {
    setPending(null);
    setError(null);
  };

  const confirm = async () => {
    if (!pending || withdraw.isPending) return;
    setError(null);
    try {
      await withdraw.mutateAsync(pending.id);
      showToast({ message: t("done"), tone: ToastTone.Success });
      close();
    } catch (withdrawError) {
      setError(errorMessage(withdrawError, t("failed")));
    }
  };

  return {
    canWithdraw: canWithdrawPeerRequest,
    /** The request whose confirmation is open. */
    pending,
    ask: (request: WithdrawablePeerRequest) => {
      setError(null);
      setPending(request);
    },
    close,
    /** Escape or Vazgeç while the request is on its way would hide its outcome. */
    dismiss: () => {
      if (!withdraw.isPending) close();
    },
    confirm,
    error,
    isWithdrawing: withdraw.isPending,
  };
}

/**
 * Each accepted peer match's upcoming session and pending proposal, and so what it offers next. Off while `enabled`
 * is false: a profile with no match asks for neither.
 */
function usePeerMatchNextSteps(enabled = true) {
  const sessions = usePeerRequestSessions({ enabled });
  const proposals = useMyMeetingProposalsQuery({ enabled });
  const pendingTimes = useMemo(
    () => pendingPeerProposals(proposals.data ?? []),
    [proposals.data],
  );
  const sessionOf = (requestId: string) =>
    sessions.byRequest.get(requestId) ?? null;
  const proposalOf = (requestId: string) => pendingTimes.get(requestId) ?? null;
  return {
    sessionOf,
    proposalOf,
    sessionsLoading: sessions.isLoading,
    // A time still loading could turn out to be pending, so no booking button shows until both are in.
    stepOf: (requestId: string) =>
      peerMatchNextStep(
        sessionOf(requestId) !== null,
        proposalOf(requestId) !== null,
        sessions.isLoading || proposals.isPending,
      ),
  };
}

/** Aldığım mentorluklar: active mentorships (accepted requests) with their next session, and the other requests. */
export function useMyPeerMentorships() {
  const requests = usePeerMentoringRequests();
  const next = usePeerMatchNextSteps();
  const withdrawal = usePeerRequestWithdrawal();
  const [booking, setBooking] = useState<PeerMentoringRequest | null>(null);
  const split = splitPeerRequests(requests.data ?? []);
  return {
    /** The accepted request whose "Görüşme Planla" dialog is open. */
    booking,
    openBooking: setBooking,
    closeBooking: () => setBooking(null),
    query: requests,
    count: requests.data?.length ?? 0,
    active: split.active,
    /** Waiting for the mentor. */
    pending: split.others.filter(
      (request) => !CLOSED_PEER_REQUEST_STATUSES.includes(request.status),
    ),
    /** Ended without a mentorship; "Başka mentor bul" on each. */
    closed: split.others.filter((request) =>
      CLOSED_PEER_REQUEST_STATUSES.includes(request.status),
    ),
    sessionOf: next.sessionOf,
    /** A time proposed for the match and not yet confirmed; it is answered on Randevularım, not booked anew. */
    proposalOf: next.proposalOf,
    /** Its upcoming session, its pending time, or booking the next session. */
    nextStepOf: next.stepOf,
    sessionsLoading: next.sessionsLoading,
    withdrawal,
  };
}

/**
 * The "Talep gönder" dialog: one of the mentor's categories and a short message. Once sent, the dialog shows the
 * request it created ("Talebin iletildi") instead of the form. The topic asked in "Bana uygun mentoru bul" is picked.
 */
export function usePeerMentorRequestForm(
  mentor: PeerMentorCard,
  answers: PeerMatchAnswers | null = null,
) {
  const t = useTranslations("iaIskur.take.dialog");
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<PeerTopicCategory | null>(
    mentor.categories.find((item) => item === answers?.topic) ??
      mentor.categories[0] ??
      null,
  );
  const [message, setMessage] = useState("");
  const [slotId, setSlotId] = useState<string | null>(null);
  const [format, setFormat] = useState<PeerMeetingFormat>(
    PeerMeetingFormat.Online,
  );
  const [error, setError] = useState<string | null>(null);
  const formats = peerRequestFormats(mentor);
  // A pick the mentor stopped offering (their place cleared while the dialog was open) shows as what is sent: online.
  const selectedFormat = formats.includes(format)
    ? format
    : PeerMeetingFormat.Online;
  const slotsQuery = useQuery({
    queryKey: [...PEER_MENTOR_SLOTS_QUERY_KEY, mentor.mentorId],
    queryFn: () => getPeerMentorSlots(mentor.mentorId),
  });
  const send = useMutation({
    mutationFn: (input: CreatePeerMentoringRequestInput) =>
      createPeerMentoringRequest(input),
    onSuccess: () => invalidatePeerRequests(queryClient),
    // Someone else may have just taken the time, or the coordinator closed the requests: show what still holds.
    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: PEER_REQUEST_WINDOW_QUERY_KEY,
      });
      return queryClient.invalidateQueries({
        queryKey: [...PEER_MENTOR_SLOTS_QUERY_KEY, mentor.mentorId],
      });
    },
  });

  // A failed background refetch keeps the times already shown.
  const hasSlots = slotsQuery.data !== undefined;
  const freeSlots = slotsQuery.data ?? [];
  // A time that is gone after a refresh is no longer picked.
  const slot = freeSlots.find((item) => item.id === slotId) ?? null;
  const noSlots = hasSlots && freeSlots.length === 0;

  const changeMessage = (value: string) => {
    setError(null);
    setMessage(value);
  };
  const pickSlot = (id: string) => {
    setError(null);
    setSlotId(id);
  };
  const pickFormat = (value: PeerMeetingFormat) => {
    setError(null);
    setFormat(value);
  };

  const submit = async () => {
    if (send.isPending || noSlots) return;
    const text = message.trim();
    if (text.length < PEER_REQUEST_MESSAGE_MIN) {
      setError(t("messageTooShort", { min: PEER_REQUEST_MESSAGE_MIN }));
      return;
    }
    if (!slot) {
      setError(t("slots.required"));
      return;
    }
    if (!category) return;
    try {
      await send.mutateAsync({
        mentorId: mentor.mentorId,
        category,
        message: text,
        slotId: slot.id,
        format: selectedFormat,
      });
    } catch (sendError) {
      setError(errorMessage(sendError, t("failed")));
    }
  };

  return {
    category,
    setCategory,
    message,
    setMessage: changeMessage,
    messageLength: message.trim().length,
    minLength: PEER_REQUEST_MESSAGE_MIN,
    maxLength: PEER_REQUEST_MESSAGE_MAX,
    slots: {
      isLoading: slotsQuery.isLoading,
      loadError: hasSlots ? null : slotsQuery.error,
      /** The mentor has no free time to pick, so the request can't be sent. */
      none: noSlots,
      list: freeSlots,
      selected: slot,
      pick: pickSlot,
    },
    format: {
      selected: selectedFormat,
      /** Online always; face to face only where the mentor names a place. */
      options: formats,
      place: mentor.meetingPlace?.trim() ?? null,
      pick: pickFormat,
    },
    canSend: hasSlots && !noSlots,
    error,
    isSending: send.isPending,
    submit,
    /** The request just sent; null while the form is still open. */
    sent: send.data ?? null,
  };
}
