"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import {
  PEER_MENTORS_QUERY_KEY,
  usePeerMatchReasons,
  usePeerRequestsClosed,
} from "@/hooks/use-peer-mentoring";
import {
  PROFILE_COMPLETION_CATEGORIES_QUERY_KEY,
  PROFILE_COMPLETION_QUERY_KEY,
} from "@/hooks/use-student-profile-completion";
import type { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { EMPTY_PROFILE_COMPLETION } from "@/lib/client/fixtures/student-profile-completion";
import { getPeerMatches } from "@/lib/client/peer-mentoring";
import {
  getProfileCompletionCategories,
  getStudentProfileCompletion,
} from "@/lib/client/student-profile-completion";
import {
  initialPeerMatchDraft,
  isSavedTopic,
  otherPeerTopics,
  PEER_MATCH_HREF,
  PEER_MATCH_STEPS,
  peerMatchAnswers,
  peerMatchHref,
  peerMatchProfileHref,
  subTopicsOf,
  togglePeerMatchSubTopic,
  withPeerMatchTopic,
} from "@/lib/peer-match";
import { chosenSubtopics } from "@/lib/peer-mentoring";
import {
  PeerMatchStep,
  PeerRequestAvailability,
  type PeerMatchAnswers,
  type PeerMatchDraft,
} from "@/types/iskur-student";

/**
 * "Bana uygun mentoru bul": two questions, then the mentors. The answers live in the URL once they are complete, so
 * Back and a reload keep them and nothing is stored.
 */
export function usePeerMatch() {
  const t = useTranslations("iaIskur.take.match");
  const router = useRouter();
  const answers = peerMatchAnswers(useSearchParams());
  const [edits, setEdits] = useState<PeerMatchDraft | null>(answers);
  const [step, setStep] = useState(PeerMatchStep.Topic);
  const [error, setError] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);
  const profile = useQuery({
    queryKey: PROFILE_COMPLETION_QUERY_KEY,
    queryFn: getStudentProfileCompletion,
  });
  const catalogueQuery = useQuery({
    queryKey: PROFILE_COMPLETION_CATEGORIES_QUERY_KEY,
    queryFn: getProfileCompletionCategories,
  });
  const interests = profile.data ?? EMPTY_PROFILE_COMPLETION;
  const catalogue = catalogueQuery.data ?? [];
  const draft = edits ?? initialPeerMatchDraft(interests, catalogue);
  const index = PEER_MATCH_STEPS.indexOf(step);

  const change = (next: PeerMatchDraft) => {
    setError(null);
    setEdits(next);
  };

  const goTo = (next: PeerMatchStep) => {
    setError(null);
    setMoved(true);
    setStep(next);
  };

  const show = (next: PeerMatchAnswers) => {
    setMoved(true);
    setEdits(next);
    router.push(peerMatchHref(next));
  };

  const next = () => {
    const { topic } = draft;
    if (topic === null) {
      setError(t("topic.required"));
      return;
    }
    const following = PEER_MATCH_STEPS[index + 1];
    if (following) goTo(following);
    else show({ ...draft, topic });
  };

  return {
    /** Set once every question is answered; the results show then. */
    answers,
    /** The questions need the catalogue; without the saved interests they just open empty. */
    isLoading: catalogueQuery.isLoading || profile.isLoading,
    error: catalogueQuery.error,
    noActiveCategories: catalogueQuery.isSuccess && catalogue.length === 0,
    categories: catalogue.map((item) => item.id),
    subTopics: subTopicsOf(draft.topic, catalogue),
    answeredSubTopics: chosenSubtopics(catalogue, answers?.subTopics ?? []),
    draft,
    /** True once the student moved between screens; from then on each new screen's heading takes focus. */
    moved,
    fromProfile: isSavedTopic(draft, interests),
    stepError: error,
    step,
    stepIndex: index,
    isFirst: index === 0,
    isLast: index === PEER_MATCH_STEPS.length - 1,
    setTopic: (topic: PeerTopicCategory) =>
      change(withPeerMatchTopic(draft, topic, interests, catalogue)),
    toggleSubTopic: (id: string) => change(togglePeerMatchSubTopic(draft, id)),
    setThisWeek: (thisWeek: boolean) => change({ ...draft, thisWeek }),
    back: () => {
      const previous = PEER_MATCH_STEPS[index - 1];
      if (previous) goTo(previous);
    },
    next,
    /** "Cevapları değiştir": the questions again, with the answers still filled in. */
    edit: () => {
      setEdits(answers);
      goTo(PeerMatchStep.Topic);
      router.push(PEER_MATCH_HREF);
    },
    /** Another topic from the results: its sub-topics are other ones, the rest stays. */
    showTopic: (topic: PeerTopicCategory) => {
      if (answers) show({ ...answers, topic, subTopics: [] });
    },
  };
}

/** The results for one set of answers. */
export function usePeerMatchResults(answers: PeerMatchAnswers) {
  const reasonsOf = usePeerMatchReasons();
  const requestsClosed = usePeerRequestsClosed();
  const matches = useQuery({
    // Under the mentors' key, so a request sent or withdrawn refreshes the results too.
    queryKey: [...PEER_MENTORS_QUERY_KEY, "match", answers],
    queryFn: () => getPeerMatches(answers),
  });
  const profile = useQuery({
    queryKey: PROFILE_COMPLETION_QUERY_KEY,
    queryFn: getStudentProfileCompletion,
  });
  const found = matches.data?.mentors ?? [];
  return {
    isLoading: matches.isLoading,
    error: matches.error,
    loaded: matches.isSuccess,
    total: matches.data?.total ?? 0,
    requestsClosed,
    availability: requestsClosed
      ? PeerRequestAvailability.Closed
      : PeerRequestAvailability.Open,
    mentors: found.map((match) => ({
      mentor: match.mentor,
      reasons: reasonsOf(answers, match),
      href: peerMatchProfileHref(match.mentor.mentorId, answers),
    })),
    /** More matched than fit on the page. */
    best: (matches.data?.total ?? 0) > found.length,
    /** The student named sub-topics, and nobody found lists one. */
    noSubTopic:
      answers.subTopics.length > 0 &&
      found.length > 0 &&
      found.every((match) => match.subTopics.length === 0),
    /** The student is in a hurry, and nobody shown has a free hour; a single card says so itself. */
    noneFree:
      answers.thisWeek &&
      found.length > 1 &&
      found.every((match) => !match.mentor.availableThisWeek),
    /** Offered only beside a short list. */
    otherTopics:
      matches.data?.total === found.length
        ? otherPeerTopics(
            matches.data.otherTopics,
            profile.data ?? EMPTY_PROFILE_COMPLETION,
          )
        : [],
  };
}
