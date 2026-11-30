import { describe, expect, it } from "vitest";

import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { PROFILE_COMPLETION_CATEGORIES } from "@/lib/client/fixtures/student-profile-completion";
import {
  initialPeerMatchDraft,
  isSavedTopic,
  otherPeerTopics,
  PEER_MATCH_HREF,
  peerMatchAnswers,
  peerMatchAnswersIn,
  peerMatchHref,
  peerMatchProfileHref,
  peerMatchRequestParams,
  subTopicsOf,
  togglePeerMatchSubTopic,
  withPeerMatchTopic,
} from "@/lib/peer-match";
import { PeerMatchNeed, type PeerMatchAnswers } from "@/types/iskur-student";

const answers: PeerMatchAnswers = {
  topic: PeerTopicCategory.CareerInternship,
  subTopics: ["fixture-cv", "interview-preparation"],
  need: PeerMatchNeed.Decide,
  thisWeek: true,
};
const bare: PeerMatchAnswers = {
  topic: PeerTopicCategory.CampusLife,
  subTopics: [],
  need: null,
  thisWeek: false,
};
const catalogue = PROFILE_COMPLETION_CATEGORIES;
const none = { topics: [], subtopics: [] };

function paramsOf(href: string) {
  return new URL(href, "http://localhost").searchParams;
}

describe("peer match links", () => {
  it.each([answers, bare])("carry the answers back unchanged", (given) => {
    expect(peerMatchAnswers(paramsOf(peerMatchHref(given)))).toEqual(given);
    expect(
      peerMatchAnswers(paramsOf(peerMatchProfileHref("mentor-1", given))),
    ).toEqual(given);
  });

  it("leave out what was not answered", () => {
    expect(peerMatchHref(bare)).toBe(`${PEER_MATCH_HREF}?topic=CAMPUS_LIFE`);
    expect(peerMatchProfileHref("mentor-1", bare)).toBe(
      "/student/peer-mentoring/mentors/mentor-1?topic=CAMPUS_LIFE",
    );
  });

  it("hold no answers without a known topic", () => {
    expect(peerMatchAnswers(new URLSearchParams())).toBeNull();
    expect(peerMatchAnswers(new URLSearchParams("topic=FINTECH"))).toBeNull();
  });

  it("read an unknown need or time as unanswered and a repeated sub-topic once", () => {
    expect(
      peerMatchAnswers(
        new URLSearchParams("topic=CAMPUS_LIFE&need=win&when=now&sub=a&sub=a"),
      ),
    ).toEqual({ ...bare, subTopics: ["a"] });
  });

  it("read a page's search params the same way", () => {
    expect(
      peerMatchAnswersIn({
        topic: "CAREER_INTERNSHIP",
        sub: ["fixture-cv", "interview-preparation"],
        need: "decide",
        when: "week",
        other: undefined,
      }),
    ).toEqual(answers);
    expect(peerMatchAnswersIn({})).toBeNull();
  });
});

describe("peerMatchRequestParams", () => {
  it("sends what the ranking uses, and never the need", () => {
    expect(peerMatchRequestParams(answers)).toEqual({
      category: PeerTopicCategory.CareerInternship,
      subTopics: "fixture-cv,interview-preparation",
      thisWeek: true,
    });
    expect(peerMatchRequestParams(bare)).toEqual({
      category: PeerTopicCategory.CampusLife,
      subTopics: undefined,
      thisWeek: undefined,
    });
  });
});

describe("the questions' answers", () => {
  it("open on the first saved interest the program still has, with its saved sub-topics only", () => {
    const interests = {
      topics: [
        PeerTopicCategory.Entrepreneurship,
        PeerTopicCategory.CareerInternship,
      ],
      subtopics: ["interview-preparation", "fixture-cv", "pitching"],
    };
    const active = catalogue.filter(
      (item) => item.id !== PeerTopicCategory.Entrepreneurship,
    );
    const draft = initialPeerMatchDraft(interests, active);
    expect(draft).toEqual({
      topic: PeerTopicCategory.CareerInternship,
      subTopics: ["fixture-cv", "interview-preparation"],
      need: null,
      thisWeek: false,
    });
    expect(isSavedTopic(draft, interests)).toBe(true);
  });

  it("open empty without saved interests", () => {
    const draft = initialPeerMatchDraft(none, catalogue);
    expect(draft.topic).toBeNull();
    expect(isSavedTopic(draft, none)).toBe(false);
    expect(subTopicsOf(null, catalogue)).toEqual([]);
  });

  it("drop the other topic's sub-topics when the topic changes and keep the rest", () => {
    expect(
      withPeerMatchTopic(
        answers,
        PeerTopicCategory.CampusLife,
        { topics: [], subtopics: ["fixture-clubs"] },
        catalogue,
      ),
    ).toEqual({
      ...answers,
      topic: PeerTopicCategory.CampusLife,
      subTopics: ["fixture-clubs"],
    });
  });

  it("add and remove a sub-topic", () => {
    const added = togglePeerMatchSubTopic(bare, "fixture-clubs");
    expect(added.subTopics).toEqual(["fixture-clubs"]);
    expect(togglePeerMatchSubTopic(added, "fixture-clubs").subTopics).toEqual(
      [],
    );
  });
});

describe("otherPeerTopics", () => {
  it("offers the student's interests first, then the topics with most mentors, three at most", () => {
    const topics = [
      { category: PeerTopicCategory.TechnicalDigital, mentorCount: 1 },
      { category: PeerTopicCategory.CampusLife, mentorCount: 17 },
      { category: PeerTopicCategory.International, mentorCount: 6 },
      { category: PeerTopicCategory.Entrepreneurship, mentorCount: 5 },
    ];
    expect(
      otherPeerTopics(topics, {
        topics: [PeerTopicCategory.TechnicalDigital],
        subtopics: [],
      }).map((item) => item.category),
    ).toEqual([
      PeerTopicCategory.TechnicalDigital,
      PeerTopicCategory.CampusLife,
      PeerTopicCategory.International,
    ]);
    expect(topics[0]?.category).toBe(PeerTopicCategory.TechnicalDigital);
  });
});
