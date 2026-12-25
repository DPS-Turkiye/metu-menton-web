import { describe, expect, it } from "vitest";

import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import {
  ProgramFeature,
  ProgramStatus,
  ProgramType,
} from "@/interfaces/program";
import { PeerSessionState } from "@/interfaces/program-report";
import {
  categoryOf,
  COORDINATOR_MENTORSHIPS_LIST_HREF,
  filterPeerMatches,
  handMatchWarnings,
  initialMentorshipsTab,
  initialPeerMatchChoice,
  mentorsForCategory,
  MENTORSHIPS_TAB_PARAM,
  ongoingPeerMatchesHref,
  peerMatchFilterCounts,
  peerMatchPrograms,
  peerMatchSessionSummary,
} from "@/lib/coordinator-peer-matches";
import {
  CoordinatorMentorshipsTab,
  HandMatchWarning,
  PeerMatchFilter,
  PeerMatchSessionKind,
} from "@/types/coordinator-peer-matches";
import {
  coordinatorPeerMatch,
  handMatchMentor,
  peerMatchSession,
} from "@test/fixtures/coordinator-peer-matches";
import { coordinatorProgram } from "@test/fixtures/coordinator-programs";

const held = peerMatchSession({
  meetingId: "held",
  scheduledAt: "2026-12-02T11:00:00Z",
  state: PeerSessionState.Held,
});
const noShow = peerMatchSession({
  meetingId: "no-show",
  scheduledAt: "2026-12-09T11:00:00Z",
  state: PeerSessionState.NoShow,
});
const soon = peerMatchSession({
  meetingId: "soon",
  scheduledAt: "2026-12-16T11:00:00Z",
});
const later = peerMatchSession({
  meetingId: "later",
  scheduledAt: "2026-12-23T11:00:00Z",
});

describe("peerMatchSessionSummary", () => {
  it("shows the soonest planned session, whatever order the sessions come in", () => {
    expect(
      peerMatchSessionSummary(
        coordinatorPeerMatch({ sessions: [later, held, soon] }),
      ),
    ).toEqual({ kind: PeerMatchSessionKind.Next, session: soon });
  });

  it("shows the newest session with its state when nothing is planned", () => {
    expect(
      peerMatchSessionSummary(
        coordinatorPeerMatch({ sessions: [noShow, held] }),
      ),
    ).toEqual({ kind: PeerMatchSessionKind.Last, session: noShow });
  });

  it("says no session has been booked when the match has none", () => {
    expect(
      peerMatchSessionSummary(coordinatorPeerMatch({ sessions: [] })),
    ).toEqual({ kind: PeerMatchSessionKind.None });
  });
});

describe("filterPeerMatches", () => {
  const ongoing = coordinatorPeerMatch();
  const ended = coordinatorPeerMatch({
    requestId: "request-2",
    mentor: { id: "mentor-2", name: "Can Işık" },
    mentee: { id: "mentee-2", name: "İrem Kaya" },
    ended: true,
    endedAt: "2026-12-10T09:00:00Z",
  });

  it("keeps the ongoing or the ended ones, or both", () => {
    const all = [ongoing, ended];
    expect(
      filterPeerMatches(all, { filter: PeerMatchFilter.All, search: "" }),
    ).toEqual(all);
    expect(
      filterPeerMatches(all, { filter: PeerMatchFilter.Ongoing, search: "" }),
    ).toEqual([ongoing]);
    expect(
      filterPeerMatches(all, { filter: PeerMatchFilter.Ended, search: "" }),
    ).toEqual([ended]);
  });

  it("finds a match by its mentor's or mentee's name, with Turkish case rules", () => {
    const all = [ongoing, ended];
    expect(
      filterPeerMatches(all, { filter: PeerMatchFilter.All, search: " ışık " }),
    ).toEqual([ended]);
    expect(
      filterPeerMatches(all, { filter: PeerMatchFilter.All, search: "isik" }),
    ).toEqual([]);
    expect(
      filterPeerMatches(all, { filter: PeerMatchFilter.All, search: "İREM" }),
    ).toEqual([ended]);
    expect(
      filterPeerMatches(all, { filter: PeerMatchFilter.All, search: "ayşe" }),
    ).toEqual([ongoing]);
  });
});

describe("peerMatchFilterCounts", () => {
  it("counts every match, the ongoing ones and the ended ones", () => {
    expect(
      peerMatchFilterCounts([
        coordinatorPeerMatch(),
        coordinatorPeerMatch({ requestId: "r-2" }),
        coordinatorPeerMatch({ requestId: "r-3", ended: true }),
      ]),
    ).toEqual({
      [PeerMatchFilter.All]: 3,
      [PeerMatchFilter.Ongoing]: 2,
      [PeerMatchFilter.Ended]: 1,
    });
  });
});

describe("peerMatchPrograms", () => {
  it("offers only the running programs whose peer mentoring the caller runs", () => {
    const peer = coordinatorProgram({
      id: "peer",
      type: ProgramType.PeerMentoring,
    });
    const mine = coordinatorProgram({
      id: "mine",
      type: ProgramType.Semester,
      features: [ProgramFeature.PeerMentoring, ProgramFeature.OfficeHours],
      myFeatures: [ProgramFeature.PeerMentoring],
    });
    const notMine = coordinatorProgram({
      id: "not-mine",
      type: ProgramType.Semester,
      features: [ProgramFeature.PeerMentoring, ProgramFeature.OfficeHours],
      myFeatures: [ProgramFeature.OfficeHours],
    });
    const startups = coordinatorProgram({ id: "startups" });
    const lastTerm = coordinatorProgram({
      id: "last-term",
      type: ProgramType.PeerMentoring,
      status: ProgramStatus.Completed,
    });

    expect(
      peerMatchPrograms([peer, mine, notMine, startups, lastTerm]),
    ).toEqual([peer, mine]);
  });
});

describe("initialMentorshipsTab", () => {
  it("opens peer matches, unless a link names one mentorship or the list's tab", () => {
    expect(initialMentorshipsTab(null, null)).toBe(
      CoordinatorMentorshipsTab.PeerMatches,
    );
    expect(initialMentorshipsTab(null, "unknown")).toBe(
      CoordinatorMentorshipsTab.PeerMatches,
    );
    expect(initialMentorshipsTab("mentorship-1", null)).toBe(
      CoordinatorMentorshipsTab.Mentorships,
    );
    expect(initialMentorshipsTab(null, MENTORSHIPS_TAB_PARAM)).toBe(
      CoordinatorMentorshipsTab.Mentorships,
    );
    expect(COORDINATOR_MENTORSHIPS_LIST_HREF).toBe(
      "/coordinator/mentorships?tab=mentorships",
    );
  });
});

describe("ongoingPeerMatchesHref", () => {
  it("asks for the ongoing matches, and for the program only when one is picked", () => {
    expect(ongoingPeerMatchesHref(null)).toBe(
      "/coordinator/mentorships?filter=ongoing",
    );
    expect(ongoingPeerMatchesHref("program-1")).toBe(
      "/coordinator/mentorships?filter=ongoing&program=program-1",
    );
  });
});

describe("initialPeerMatchChoice", () => {
  it("starts with the filter and the program the address names", () => {
    expect(initialPeerMatchChoice("ongoing", "program-1")).toEqual({
      filter: PeerMatchFilter.Ongoing,
      programId: "program-1",
    });
  });

  it.each([null, "", "unknown"])(
    "shows every match of every program when the filter is %j and no program is named",
    (filterParam) => {
      expect(initialPeerMatchChoice(filterParam, "")).toEqual({
        filter: PeerMatchFilter.All,
        programId: null,
      });
    },
  );
});

describe("handMatchWarnings", () => {
  it("warns of nothing before a mentor is picked or for a mentor with room who lists the category", () => {
    expect(handMatchWarnings(null, PeerTopicCategory.CareerInternship)).toEqual(
      [],
    );
    expect(
      handMatchWarnings(handMatchMentor(), PeerTopicCategory.CareerInternship),
    ).toEqual([]);
    expect(handMatchWarnings(handMatchMentor(), null)).toEqual([]);
  });

  it("warns of a full or paused mentor and of a category the mentor does not list", () => {
    expect(
      handMatchWarnings(
        handMatchMentor({
          menteeCapacity: 2,
          activeMentees: 2,
          acceptingRequests: false,
        }),
        PeerTopicCategory.AcademicDevelopment,
      ),
    ).toEqual([
      HandMatchWarning.Full,
      HandMatchWarning.Paused,
      HandMatchWarning.CategoryNotListed,
    ]);
  });

  it("never calls a mentor without a limit full", () => {
    expect(
      handMatchWarnings(
        handMatchMentor({ menteeCapacity: null, activeMentees: 40 }),
        PeerTopicCategory.CareerInternship,
      ),
    ).toEqual([]);
  });
});

describe("mentorsForCategory", () => {
  const career = handMatchMentor({ id: "career" });
  const academic = handMatchMentor({
    id: "academic",
    categories: [PeerTopicCategory.AcademicDevelopment],
  });

  it("puts the mentors who list the category first and keeps every mentor", () => {
    expect(
      mentorsForCategory(
        [career, academic],
        PeerTopicCategory.AcademicDevelopment,
      ).map((mentor) => mentor.id),
    ).toEqual(["academic", "career"]);
    expect(
      mentorsForCategory([career, academic], null).map((mentor) => mentor.id),
    ).toEqual(["career", "academic"]);
  });
});

describe("categoryOf", () => {
  it("reads a category and nothing else", () => {
    expect(categoryOf("CAREER_INTERNSHIP")).toBe(
      PeerTopicCategory.CareerInternship,
    );
    expect(categoryOf("")).toBeNull();
    expect(categoryOf("Kariyer ve Staj")).toBeNull();
  });
});
