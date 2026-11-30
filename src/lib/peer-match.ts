import {
  PeerTopicCategory,
  type PeerCategoryCount,
} from "@/interfaces/peer-mentoring";
import type {
  ProfileCompletionCategory,
  StudentProfileCompletion,
} from "@/interfaces/student-profile-completion";
import { isEnumValue } from "@/lib/enum";
import { peerMentorProfileHref } from "@/lib/peer-mentoring";
import { toggleInterestSubtopic } from "@/lib/student-interests";
import {
  PeerMatchNeed,
  PeerMatchStep,
  type PeerMatchAnswers,
  type PeerMatchDraft,
} from "@/types/iskur-student";

export const PEER_MATCH_HREF = "/student/peer-mentoring/match";

export const PEER_MATCH_STEPS = Object.values(PeerMatchStep);

export const PEER_MATCH_NEEDS = Object.values(PeerMatchNeed);

const PARAM = {
  topic: "topic",
  subTopic: "sub",
  need: "need",
  when: "when",
} as const;

/** The one "when" the URL names; without it the student is in no hurry. */
const THIS_WEEK = "week";

/** The answers a link carries, or null when it names no topic. An unknown sub-topic simply matches no mentor. */
export function peerMatchAnswers(
  params: Pick<URLSearchParams, "get" | "getAll">,
): PeerMatchAnswers | null {
  const topic = params.get(PARAM.topic);
  if (!isEnumValue(PeerTopicCategory, topic)) return null;
  const need = params.get(PARAM.need);
  return {
    topic,
    subTopics: [...new Set(params.getAll(PARAM.subTopic))],
    need: isEnumValue(PeerMatchNeed, need) ? need : null,
    thisWeek: params.get(PARAM.when) === THIS_WEEK,
  };
}

/** The same, for a page's `searchParams`. */
export function peerMatchAnswersIn(
  params: Record<string, string | string[] | undefined>,
) {
  return peerMatchAnswers(
    new URLSearchParams(
      Object.entries(params).flatMap(([name, value]) =>
        [value ?? []].flat().map((item) => [name, item]),
      ),
    ),
  );
}

function peerMatchQuery(answers: PeerMatchAnswers) {
  const query = new URLSearchParams({ [PARAM.topic]: answers.topic });
  for (const subTopic of answers.subTopics) {
    query.append(PARAM.subTopic, subTopic);
  }
  if (answers.need) query.set(PARAM.need, answers.need);
  if (answers.thisWeek) query.set(PARAM.when, THIS_WEEK);
  return query.toString();
}

/** The results for these answers; Back and a reload show them again without storing anything. */
export function peerMatchHref(answers: PeerMatchAnswers) {
  return `${PEER_MATCH_HREF}?${peerMatchQuery(answers)}`;
}

/** A found mentor's profile, which keeps the answers for its reasons, its request and its way back. */
export function peerMatchProfileHref(
  mentorId: string,
  answers: PeerMatchAnswers,
) {
  return `${peerMentorProfileHref(mentorId)}?${peerMatchQuery(answers)}`;
}

/** What the backend ranks on; the need is not part of it. */
export function peerMatchRequestParams(answers: PeerMatchAnswers) {
  return {
    category: answers.topic,
    subTopics:
      answers.subTopics.length > 0 ? answers.subTopics.join(",") : undefined,
    thisWeek: answers.thisWeek ? true : undefined,
  };
}

type Interests = Pick<StudentProfileCompletion, "topics" | "subtopics">;

function savedSubTopics(
  topic: PeerTopicCategory,
  interests: Interests,
  catalogue: readonly ProfileCompletionCategory[],
) {
  const offered = subTopicsOf(topic, catalogue).map((sub) => sub.id);
  return offered.filter((id) => interests.subtopics.includes(id));
}

export function subTopicsOf(
  topic: PeerTopicCategory | null,
  catalogue: readonly ProfileCompletionCategory[],
) {
  return catalogue.find((item) => item.id === topic)?.subtopics ?? [];
}

/** The questions as they open: the first saved interest the program still has, with its saved sub-topics. */
export function initialPeerMatchDraft(
  interests: Interests,
  catalogue: readonly ProfileCompletionCategory[],
): PeerMatchDraft {
  const empty: PeerMatchDraft = {
    topic: null,
    subTopics: [],
    need: null,
    thisWeek: false,
  };
  const topic = interests.topics.find((id) =>
    catalogue.some((item) => item.id === id),
  );
  return topic ? withPeerMatchTopic(empty, topic, interests, catalogue) : empty;
}

/** A topic brings its own saved sub-topics; another topic's no longer apply. */
export function withPeerMatchTopic(
  draft: PeerMatchDraft,
  topic: PeerTopicCategory,
  interests: Interests,
  catalogue: readonly ProfileCompletionCategory[],
): PeerMatchDraft {
  return {
    ...draft,
    topic,
    subTopics: savedSubTopics(topic, interests, catalogue),
  };
}

export function togglePeerMatchSubTopic(
  draft: PeerMatchDraft,
  id: string,
): PeerMatchDraft {
  const { subtopics } = toggleInterestSubtopic(
    { topics: [], subtopics: draft.subTopics },
    id,
  );
  return { ...draft, subTopics: subtopics };
}

/** Whether the chosen topic is one the student saved on their profile. */
export function isSavedTopic(draft: PeerMatchDraft, interests: Interests) {
  return draft.topic !== null && interests.topics.includes(draft.topic);
}

/** How many other topics the results offer. */
export const PEER_MATCH_OTHER_TOPICS = 3;

/** The other topics worth offering: the student's own interests first, then the ones with most mentors. */
export function otherPeerTopics(
  topics: readonly PeerCategoryCount[],
  interests: Interests,
): PeerCategoryCount[] {
  const saved = (item: PeerCategoryCount) =>
    interests.topics.includes(item.category) ? 1 : 0;
  return [...topics]
    .sort(
      (left, right) =>
        saved(right) - saved(left) || right.mentorCount - left.mentorCount,
    )
    .slice(0, PEER_MATCH_OTHER_TOPICS);
}
