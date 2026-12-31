import { describe, expect, it } from "vitest";

import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
} from "@/interfaces/appointment";
import { BadgeCode, BadgeStatus } from "@/interfaces/badges";
import { Weekday } from "@/interfaces/mentor";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  PeerExperienceKind,
  PeerMentorGateState,
  PeerTopicCategory,
  PeerTopicLevel,
} from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import type { ProfileCompletionCategory } from "@/interfaces/student-profile-completion";
import { TrainingState } from "@/interfaces/training";
import { PROFILE_COMPLETION_CATEGORIES } from "@/lib/client/fixtures/student-profile-completion";
import {
  canCancelPeerSession,
  canWithdrawPeerRequest,
  canWithdrawPeerRequestAppointment,
  chosenSubtopics,
  CLOSED_PEER_REQUEST_STATUSES,
  EMPTY_EXPERIENCE_FORM,
  experienceCardProblem,
  experienceProblemField,
  filterableCategories,
  formatProposedTime,
  formatYearMonth,
  heldProposedTime,
  hoursByDays,
  iskurBadgePending,
  iskurHomeMode,
  isLatePeerCancel,
  isPeerRequestAppointment,
  isRecordedLateCancel,
  latestGateAward,
  levelsFor,
  matchesPeerSearch,
  mentorshipSince,
  nextSessionsByRequest,
  offeredSubTopics,
  PEER_MENTORSHIPS_HREF,
  PEER_REQUEST_STATUS_TONE,
  peerBadgeProgress,
  peerMatchNextStep,
  peerMentorCapacity,
  peerMentorGateState,
  peerMentoringSide,
  peerMentorProfileHref,
  peerRequestAvailability,
  peerRequestFormats,
  peerTakeTab,
  splitPeerRequests,
  splitRecommended,
  subtopicGroupsWithCounts,
  subTopicOptions,
  toExperienceCard,
  toExperienceForm,
  weeklyHours,
} from "@/lib/peer-mentoring";
import { peerTopicNames } from "@/lib/server/peer-topic-names";
import enIskur from "@/messages/ia/iskur/en.json";
import trIskur from "@/messages/ia/iskur/tr.json";
import {
  ExperienceCardProblem,
  IskurHomeMode,
  PeerBadgeProgress,
  PeerCapacityNote,
  PeerMatchNextStep,
  PeerRequestAvailability,
  PeerTakeTab,
} from "@/types/iskur-student";

describe("peerTakeTab", () => {
  it("opens Aldığım mentorluklar only for tab=mine, which is what PEER_MENTORSHIPS_HREF links to", () => {
    expect(peerTakeTab("mine")).toBe(PeerTakeTab.Mine);
    expect(peerTakeTab(null)).toBe(PeerTakeTab.Discover);
    expect(peerTakeTab("MINE")).toBe(PeerTakeTab.Discover);
    expect(
      peerTakeTab(
        new URL(PEER_MENTORSHIPS_HREF, "https://x").searchParams.get("tab"),
      ),
    ).toBe(PeerTakeTab.Mine);
  });
});

describe("canWithdrawPeerRequest", () => {
  it("allows withdrawing only a request nobody has answered yet", () => {
    const withdrawable = Object.values(MentorshipRequestStatus).filter(
      (status) => canWithdrawPeerRequest({ status }),
    );
    expect(withdrawable).toEqual([
      MentorshipRequestStatus.CounterProposed,
      MentorshipRequestStatus.MoreInfoRequested,
      MentorshipRequestStatus.Pending,
    ]);
  });
});

describe("heldProposedTime", () => {
  it("shows the picked time only while the request is open", () => {
    const at = "2099-11-18T14:00:00Z";
    const shown = Object.values(MentorshipRequestStatus).filter(
      (status) => heldProposedTime({ status, proposedStartsAt: at }) === at,
    );
    expect(shown).toEqual([
      MentorshipRequestStatus.CounterProposed,
      MentorshipRequestStatus.MoreInfoRequested,
      MentorshipRequestStatus.Pending,
    ]);
    expect(
      heldProposedTime({
        status: MentorshipRequestStatus.Pending,
        proposedStartsAt: null,
      }),
    ).toBeNull();
  });
});

describe("peerRequestFormats", () => {
  it("offers online always and face to face only when the mentor named a place", () => {
    expect(peerRequestFormats({ meetingPlace: null })).toEqual([
      PeerMeetingFormat.Online,
    ]);
    expect(peerRequestFormats({ meetingPlace: "  " })).toEqual([
      PeerMeetingFormat.Online,
    ]);
    expect(peerRequestFormats({ meetingPlace: "Kütüphane" })).toEqual([
      PeerMeetingFormat.Online,
      PeerMeetingFormat.InPerson,
    ]);
  });
});

describe("formatProposedTime", () => {
  it("writes the weekday, day, month and Turkey time", () => {
    expect(formatProposedTime("2099-11-18T14:00:00Z")).toBe(
      "Çar 18 Kas · 17:00",
    );
    expect(formatProposedTime("2099-11-18T14:00:00Z", "en")).toBe(
      "Wed Nov 18 · 05:00 PM",
    );
  });
});

describe("peerMentoringSide", () => {
  it("opens Mentorluk Ver only for as=MENTOR", () => {
    expect(peerMentoringSide("MENTOR")).toBe(AppointmentSide.Mentor);
    expect(peerMentoringSide(null)).toBe(AppointmentSide.Mentee);
    expect(peerMentoringSide("mentor")).toBe(AppointmentSide.Mentee);
  });
});

describe("PEER_REQUEST_STATUS_TONE", () => {
  it("covers every status and never shows a waiting request as accepted", () => {
    expect(Object.keys(PEER_REQUEST_STATUS_TONE).sort()).toEqual(
      Object.values(MentorshipRequestStatus).sort(),
    );
    const accepted = PEER_REQUEST_STATUS_TONE[MentorshipRequestStatus.Accepted];
    expect(PEER_REQUEST_STATUS_TONE[MentorshipRequestStatus.Pending]).not.toBe(
      accepted,
    );
  });
});

describe("peerMentorGateState", () => {
  const active = { status: BadgeStatus.Active };
  const revoked = { status: BadgeStatus.Revoked };

  it("opens the mentor side for an active badge or MENTOR", () => {
    expect(
      peerMentorGateState({
        holdsMentor: false,
        iskurParticipant: true,
        canTakeTraining: false,
        gateAward: active,
      }),
    ).toBe(PeerMentorGateState.Earned);
    expect(
      peerMentorGateState({
        holdsMentor: true,
        iskurParticipant: false,
        canTakeTraining: false,
        gateAward: null,
      }),
    ).toBe(PeerMentorGateState.Earned);
  });

  it("says Rozet Yok to an İŞKUR student who never had the badge", () => {
    expect(
      peerMentorGateState({
        holdsMentor: false,
        iskurParticipant: true,
        canTakeTraining: false,
        gateAward: null,
      }),
    ).toBe(PeerMentorGateState.NoBadge);
  });

  it("says Rozet Yok to any other student who may take their program's training", () => {
    expect(
      peerMentorGateState({
        holdsMentor: false,
        iskurParticipant: false,
        canTakeTraining: true,
        gateAward: null,
      }),
    ).toBe(PeerMentorGateState.NoBadge);
  });

  // D4 seam: a revoked badge closes the mentor side, even for running mentorships.
  it("closes the mentor side after a revoke", () => {
    expect(
      peerMentorGateState({
        holdsMentor: false,
        iskurParticipant: true,
        canTakeTraining: false,
        gateAward: revoked,
      }),
    ).toBe(PeerMentorGateState.Revoked);
  });

  it("hides the mentor side from everyone else", () => {
    expect(
      peerMentorGateState({
        holdsMentor: false,
        iskurParticipant: false,
        canTakeTraining: false,
        gateAward: null,
      }),
    ).toBe(PeerMentorGateState.Hidden);
  });
});

describe("latestGateAward", () => {
  it("picks the newest Akran Mentoru award and ignores achievements", () => {
    expect(
      latestGateAward([
        {
          code: BadgeCode.PeerMentor,
          awardedAt: "2026-09-01T00:00:00Z",
          id: "old",
        },
        {
          code: BadgeCode.Sessions10,
          awardedAt: "2026-11-05T00:00:00Z",
          id: "achievement",
        },
        {
          code: BadgeCode.PeerMentor,
          awardedAt: "2026-11-01T00:00:00Z",
          id: "new",
        },
      ])?.id,
    ).toBe("new");
    expect(latestGateAward([])).toBeNull();
  });
});

describe("peerMentorCapacity", () => {
  it("has no bar while no capacity is set (null, zero or negative)", () => {
    expect(peerMentorCapacity(2, null)).toEqual({
      used: 2,
      capacity: null,
      filled: 2,
      percent: 0,
      note: PeerCapacityNote.Unset,
    });
    expect(peerMentorCapacity(0, 0).note).toBe(PeerCapacityNote.Unset);
    expect(peerMentorCapacity(1, -3).note).toBe(PeerCapacityNote.Unset);
  });

  it("warns when accepting one more request fills the last place", () => {
    expect(peerMentorCapacity(3, 4)).toEqual({
      used: 3,
      capacity: 4,
      filled: 3,
      percent: 75,
      note: PeerCapacityNote.LastPlace,
    });
    expect(peerMentorCapacity(0, 1).note).toBe(PeerCapacityNote.LastPlace);
  });

  it("stays open with places to spare and never rounds an open capacity up to a full bar", () => {
    expect(peerMentorCapacity(1, 4).note).toBe(PeerCapacityNote.Open);
    expect(peerMentorCapacity(1, 3).percent).toBe(33);
    expect(peerMentorCapacity(198, 200)).toMatchObject({
      percent: 99,
      note: PeerCapacityNote.Open,
    });
  });

  it("is full at capacity, and holds the bar at capacity when a lowered capacity leaves extra mentees", () => {
    expect(peerMentorCapacity(4, 4)).toMatchObject({
      filled: 4,
      percent: 100,
      note: PeerCapacityNote.Full,
    });
    expect(peerMentorCapacity(5, 4)).toEqual({
      used: 5,
      capacity: 4,
      filled: 4,
      percent: 100,
      note: PeerCapacityNote.Full,
    });
  });
});

describe("weeklyHours", () => {
  it("orders the ranges by weekday, then by start, and trims the seconds", () => {
    expect(
      weeklyHours([
        {
          dayOfWeek: Weekday.Saturday,
          startTime: "12:00:00",
          endTime: "15:00:00",
        },
        {
          dayOfWeek: Weekday.Tuesday,
          startTime: "18:00:00",
          endTime: "20:00:00",
        },
        { dayOfWeek: Weekday.Tuesday, startTime: "09:30", endTime: "10:00" },
      ]),
    ).toEqual([
      { dayOfWeek: Weekday.Tuesday, start: "09:30", end: "10:00" },
      { dayOfWeek: Weekday.Tuesday, start: "18:00", end: "20:00" },
      { dayOfWeek: Weekday.Saturday, start: "12:00", end: "15:00" },
    ]);
    expect(weeklyHours([])).toEqual([]);
  });

  it("orders 9:05 before 10:00 whether or not the times carry seconds", () => {
    const rules = [
      { dayOfWeek: Weekday.Monday, startTime: "10:00", endTime: "11:00" },
      { dayOfWeek: Weekday.Monday, startTime: "09:05:00", endTime: "09:35:00" },
    ];
    expect(weeklyHours(rules).map((range) => range.start)).toEqual([
      "09:05",
      "10:00",
    ]);
    expect(rules[0]?.startTime).toBe("10:00");
  });
});

const CATALOGUE: ProfileCompletionCategory[] = [
  {
    id: PeerTopicCategory.CareerInternship,
    subtopics: [
      { id: "cv", labelKey: "cv" },
      { id: "interview", labelKey: "project" },
    ],
  },
  {
    id: PeerTopicCategory.AcademicDevelopment,
    subtopics: [{ id: "courses", labelKey: "study" }],
  },
];

describe("subtopicGroupsWithCounts", () => {
  it("counts the picked sub-topics of each chosen category", () => {
    expect(
      subtopicGroupsWithCounts(CATALOGUE, ["interview", "cv"]).map((group) => [
        group.id,
        group.selectedCount,
      ]),
    ).toEqual([
      [PeerTopicCategory.CareerInternship, 2],
      [PeerTopicCategory.AcademicDevelopment, 0],
    ]);
  });

  it("marks each sub-topic as picked or not", () => {
    expect(subtopicGroupsWithCounts(CATALOGUE, ["cv"])[0]?.subtopics).toEqual([
      { id: "cv", labelKey: "cv", checked: true },
      { id: "interview", labelKey: "project", checked: false },
    ]);
  });
});

describe("chosenSubtopics", () => {
  it("lists the picked sub-topics in catalogue order and drops unknown ids", () => {
    expect(
      chosenSubtopics(CATALOGUE, ["courses", "gone", "cv"]).map(
        (sub) => sub.id,
      ),
    ).toEqual(["cv", "courses"]);
  });
});

describe("splitRecommended", () => {
  const mentor = (mentorId: string, shared = 0, availableThisWeek = false) => ({
    mentorId,
    shared,
    availableThisWeek,
  });
  const ids = (mentors: { mentorId: string }[]) =>
    mentors.map((item) => item.mentorId);
  const withReason = (item: { mentorId: string }) => item.mentorId !== "b";
  const shared = (item: { shared: number }) => item.shared;

  it("recommends by shared interests, then a free hour this week, then the given order, three at most", () => {
    const mentors = [
      mentor("a", 1),
      mentor("b", 5, true),
      mentor("c", 1, true),
      mentor("d", 2),
      mentor("e", 1),
      mentor("f", 1, true),
    ];
    const { recommended, others } = splitRecommended(
      mentors,
      withReason,
      shared,
      false,
    );
    expect(ids(recommended)).toEqual(["d", "c", "f"]);
    expect(ids(others)).toEqual(["a", "b", "e"]);
  });

  it("keeps the given order among equals", () => {
    const mentors = ["c", "a", "d"].map((id) => mentor(id));
    expect(
      ids(splitRecommended(mentors, withReason, shared, false).recommended),
    ).toEqual(["c", "a", "d"]);
  });

  it("treats every mentor as a search result while the student filters", () => {
    const mentors = [mentor("a"), mentor("d", 2)];
    expect(splitRecommended(mentors, withReason, shared, true)).toEqual({
      recommended: [],
      others: mentors,
    });
  });
});

describe("matchesPeerSearch", () => {
  const mentor = {
    fullName: "Işıl Demir",
    department: "İktisat",
    helpWith: "Ders denkliği konuşabiliriz.",
    categories: [PeerTopicCategory.CareerInternship],
    subTopics: ["interview-preparation", "fixture-clubs", "Serbest konu"],
  };
  const found = (query: string) =>
    matchesPeerSearch(
      mentor,
      query,
      peerTopicNames(),
      PROFILE_COMPLETION_CATEGORIES,
    );

  it.each([
    "ışıl",
    "IŞIL",
    "işil",
    "IKTISAT",
    "economics",
    "denkliği",
    " ",
    "kariyer",
    "career",
    "mülakat",
    "Interview",
  ])("finds the mentor by “%s”", (query) => {
    expect(found(query)).toBe(true);
  });

  it.each([
    ["a topic they do not offer", "kampüs"],
    ["a sub-topic of a topic that is not on their card", "toplulukları"],
    ["a sub-topic's id", "interview-prep"],
  ])("does not find them by %s", (_what, query) => {
    expect(found(query)).toBe(false);
  });

  it("finds a mentor without a department", () => {
    expect(
      matchesPeerSearch({ ...mentor, department: null }, "ışıl", {}, []),
    ).toBe(true);
  });
});

describe("splitPeerRequests", () => {
  it("separates accepted requests (active mentorships) from the rest", () => {
    const requests = [
      { id: "1", status: MentorshipRequestStatus.Pending },
      { id: "2", status: MentorshipRequestStatus.Accepted },
      { id: "3", status: MentorshipRequestStatus.Declined },
    ];
    const { active, others } = splitPeerRequests(requests);
    expect(active.map((request) => request.id)).toEqual(["2"]);
    expect(others.map((request) => request.id)).toEqual(["1", "3"]);
  });
});

describe("peerMatchNextStep", () => {
  it("leads to the upcoming session, then to a time waiting for answers, before offering to book", () => {
    expect(peerMatchNextStep(true, true, false)).toBe(
      PeerMatchNextStep.SeeAppointment,
    );
    expect(peerMatchNextStep(true, false, true)).toBe(
      PeerMatchNextStep.SeeAppointment,
    );
    expect(peerMatchNextStep(false, true, false)).toBe(
      PeerMatchNextStep.SeeProposal,
    );
    expect(peerMatchNextStep(false, false, false)).toBe(PeerMatchNextStep.Book);
  });

  it("offers nothing while the sessions are still loading", () => {
    expect(peerMatchNextStep(false, false, true)).toBe(
      PeerMatchNextStep.Waiting,
    );
  });
});

describe("peerRequestAvailability", () => {
  const open = { capacityFull: false, acceptingRequests: true };
  const full = { capacityFull: true, acceptingRequests: true };
  const paused = { capacityFull: true, acceptingRequests: false };

  it("puts an open request before a full capacity", () => {
    expect(peerRequestAvailability(true, full)).toBe(
      PeerRequestAvailability.Requested,
    );
    expect(peerRequestAvailability(false, full)).toBe(
      PeerRequestAvailability.Full,
    );
    expect(peerRequestAvailability(false, open)).toBe(
      PeerRequestAvailability.Open,
    );
    expect(peerRequestAvailability(true, full, true)).toBe(
      PeerRequestAvailability.Mentoring,
    );
  });

  it("says a program whose requests are not open yet before the mentor's own state, not before the student's", () => {
    expect(peerRequestAvailability(false, open, false, false)).toBe(
      PeerRequestAvailability.Closed,
    );
    expect(peerRequestAvailability(false, paused, false, false)).toBe(
      PeerRequestAvailability.Closed,
    );
    expect(peerRequestAvailability(true, open, false, false)).toBe(
      PeerRequestAvailability.Requested,
    );
    expect(peerRequestAvailability(true, open, true, false)).toBe(
      PeerRequestAvailability.Mentoring,
    );
  });

  it("says a mentor who paused requests takes none, full or not", () => {
    expect(peerRequestAvailability(false, paused)).toBe(
      PeerRequestAvailability.Paused,
    );
    expect(
      peerRequestAvailability(false, { ...open, acceptingRequests: false }),
    ).toBe(PeerRequestAvailability.Paused);
    expect(peerRequestAvailability(true, paused)).toBe(
      PeerRequestAvailability.Requested,
    );
  });
});

describe("peerBadgeProgress", () => {
  it.each([
    [undefined, PeerBadgeProgress.Todo],
    [TrainingState.PrismTodo, PeerBadgeProgress.Todo],
    [TrainingState.NotAvailable, PeerBadgeProgress.Todo],
    [TrainingState.PrismPending, PeerBadgeProgress.Pending],
    [TrainingState.PrismRetake, PeerBadgeProgress.Retake],
  ])("reads %s as %s", (state, progress) => {
    expect(peerBadgeProgress(state)).toBe(progress);
  });
});

describe("hoursByDays", () => {
  it("puts days with the same hours together, in week order", () => {
    const range = (dayOfWeek: Weekday, start: string, end: string) => ({
      dayOfWeek,
      start,
      end,
    });
    expect(
      hoursByDays([
        range(Weekday.Monday, "12:00", "14:00"),
        range(Weekday.Tuesday, "09:00", "10:00"),
        range(Weekday.Tuesday, "15:00", "16:00"),
        range(Weekday.Thursday, "12:00", "14:00"),
      ]),
    ).toEqual([
      {
        days: [Weekday.Monday, Weekday.Thursday],
        ranges: [{ start: "12:00", end: "14:00" }],
      },
      {
        days: [Weekday.Tuesday],
        ranges: [
          { start: "09:00", end: "10:00" },
          { start: "15:00", end: "16:00" },
        ],
      },
    ]);
    expect(hoursByDays([])).toEqual([]);
  });
});

describe("peerMentorProfileHref", () => {
  it("links to the mentor's profile with an encoded id", () => {
    expect(peerMentorProfileHref("peer 1/2")).toBe(
      "/student/peer-mentoring/mentors/peer%201%2F2",
    );
  });
});

describe("sub-topic helpers", () => {
  const catalogue: ProfileCompletionCategory[] = [
    {
      id: PeerTopicCategory.CareerInternship,
      subtopics: [
        { id: "cv", labelKey: "cv" },
        { id: "shared", labelKey: "time" },
      ],
    },
    {
      id: PeerTopicCategory.International,
      subtopics: [
        { id: "exchange", labelKey: "exchange" },
        { id: "shared", labelKey: "time" },
      ],
    },
  ];

  it("offers the chosen category's sub-topics, or every category's once", () => {
    expect(
      subTopicOptions(catalogue, PeerTopicCategory.International).map(
        (sub) => sub.id,
      ),
    ).toEqual(["exchange", "shared"]);
    expect(subTopicOptions(catalogue, null)).toEqual([]);
    expect(subTopicOptions(catalogue, PeerTopicCategory.CampusLife)).toEqual(
      [],
    );
  });

  it("pairs a mentor's sub-topics with their catalogue entry, keeping unknown ones", () => {
    expect(offeredSubTopics(catalogue, ["exchange", "Serbest"])).toEqual([
      { id: "exchange", entry: { id: "exchange", labelKey: "exchange" } },
      { id: "Serbest", entry: null },
    ]);
  });
});

describe("mentorshipSince", () => {
  it("gives the day and a month key, so each language can word it", () => {
    expect(mentorshipSince("2026-11-03T12:00:00+03:00")).toEqual({
      day: 3,
      month: "nov",
    });
    expect(mentorshipSince("2026-10-15T12:00:00+03:00")?.month).toBe("oct");
    expect(mentorshipSince("not a date")).toBeNull();
  });

  it("has every month's form in both languages", () => {
    for (let month = 1; month <= 12; month += 1) {
      const key = mentorshipSince(
        `2026-${String(month).padStart(2, "0")}-15T12:00:00+03:00`,
      )?.month;
      expect(key).toBeDefined();
      if (!key) continue;
      expect(trIskur.take.mine.sinceMonth[key]).toBeTruthy();
      expect(enIskur.take.mine.sinceMonth[key]).toBeTruthy();
    }
  });
});

describe("experience cards", () => {
  const filled = {
    title: " Yaz stajyeri ",
    organization: " ABC Lojistik ",
    startedOn: "2025-07",
    endedOn: "",
    summary: "  ",
  };

  it("asks for a title, an organisation and a start, and an end no earlier than the start", () => {
    expect(experienceCardProblem(EMPTY_EXPERIENCE_FORM)).toBe(
      ExperienceCardProblem.Title,
    );
    expect(experienceCardProblem({ ...filled, organization: " " })).toBe(
      ExperienceCardProblem.Organization,
    );
    expect(experienceCardProblem({ ...filled, startedOn: "" })).toBe(
      ExperienceCardProblem.Start,
    );
    expect(experienceCardProblem({ ...filled, endedOn: "2025-06" })).toBe(
      ExperienceCardProblem.EndBeforeStart,
    );
    expect(experienceCardProblem({ ...filled, endedOn: "2025-07" })).toBeNull();
    // A browser without a month picker lets anything be typed.
    expect(experienceCardProblem({ ...filled, startedOn: "Temmuz 2025" })).toBe(
      ExperienceCardProblem.Month,
    );
    expect(experienceCardProblem({ ...filled, endedOn: "2025-13" })).toBe(
      ExperienceCardProblem.Month,
    );
  });

  it("points each problem at its field", () => {
    expect(
      experienceProblemField(ExperienceCardProblem.Organization, filled),
    ).toBe("organization");
    expect(
      experienceProblemField(ExperienceCardProblem.Month, {
        ...filled,
        startedOn: "Temmuz",
      }),
    ).toBe("startedOn");
    expect(
      experienceProblemField(ExperienceCardProblem.Month, {
        ...filled,
        endedOn: "Ağustos",
      }),
    ).toBe("endedOn");
    expect(
      experienceProblemField(ExperienceCardProblem.EndBeforeStart, filled),
    ).toBe("endedOn");
    expect(experienceCardProblem(filled)).toBeNull();
  });

  it("turns the form into a trimmed card and back", () => {
    const card = toExperienceCard(filled);
    expect(card).toEqual({
      kind: PeerExperienceKind.Other,
      title: "Yaz stajyeri",
      organization: "ABC Lojistik",
      startedOn: "2025-07",
      endedOn: null,
      summary: null,
    });
    expect(toExperienceForm(card)).toEqual({
      title: "Yaz stajyeri",
      organization: "ABC Lojistik",
      startedOn: "2025-07",
      endedOn: "",
      summary: "",
    });
  });

  it("names a month the same way in every time zone", () => {
    expect(formatYearMonth("2025-07", "tr")).toBe("Temmuz 2025");
    expect(formatYearMonth("2024-09", "en")).toBe("September 2024");
    expect(formatYearMonth("not-a-month", "tr")).toBe("not-a-month");
  });

  it("keeps levels only for the chosen categories", () => {
    expect(
      levelsFor(
        {
          [PeerTopicCategory.CareerInternship]: PeerTopicLevel.Advanced,
          [PeerTopicCategory.International]: PeerTopicLevel.Basic,
        },
        [PeerTopicCategory.CareerInternship, PeerTopicCategory.CampusLife],
      ),
    ).toEqual({
      [PeerTopicCategory.CareerInternship]: PeerTopicLevel.Advanced,
    });
  });
});

describe("isPeerRequestAppointment", () => {
  const sent = {
    id: "request-1",
    requestId: "request-1",
    kind: AppointmentKind.PeerMentoring,
    side: AppointmentSide.Mentee,
    status: AppointmentStatus.Pending,
  };

  it("is a sent peer request at its held time: pending, as the mentee, under the request's own id", () => {
    expect(isPeerRequestAppointment(sent)).toBe(true);
  });

  it("is not a meeting, a request on the mentor's side, another status or Office Hours", () => {
    expect(isPeerRequestAppointment({ ...sent, id: "meeting-1" })).toBe(false);
    expect(
      isPeerRequestAppointment({ ...sent, side: AppointmentSide.Mentor }),
    ).toBe(false);
    expect(
      isPeerRequestAppointment({
        ...sent,
        status: AppointmentStatus.Confirmed,
      }),
    ).toBe(false);
    expect(
      isPeerRequestAppointment({
        ...sent,
        kind: AppointmentKind.OfficeHours,
        requestId: null,
      }),
    ).toBe(false);
  });
});

describe("canWithdrawPeerRequestAppointment", () => {
  it("offers the withdraw only while the held time is ahead", () => {
    const row = {
      id: "request-1",
      requestId: "request-1",
      kind: AppointmentKind.PeerMentoring,
      side: AppointmentSide.Mentee,
      status: AppointmentStatus.Pending,
      startsAt: "2026-11-10T09:00:00.000Z",
      endsAt: "2026-11-10T09:30:00.000Z",
      alternative: null,
    };
    expect(
      canWithdrawPeerRequestAppointment(
        row,
        new Date("2026-11-09T09:00:00.000Z"),
      ),
    ).toBe(true);
    expect(
      canWithdrawPeerRequestAppointment(
        row,
        new Date("2026-11-11T09:00:00.000Z"),
      ),
    ).toBe(false);
  });
});

describe("canCancelPeerSession", () => {
  const now = new Date("2026-11-09T09:00:00.000Z");
  const session = {
    id: "meeting-1",
    requestId: "request-1",
    kind: AppointmentKind.PeerMentoring,
    status: AppointmentStatus.Confirmed,
    startsAt: "2026-11-09T09:30:00.000Z",
  };

  it("offers the cancel on a booked peer session until it starts", () => {
    expect(canCancelPeerSession(session, now)).toBe(true);
    expect(
      canCancelPeerSession(session, new Date("2026-11-09T09:30:00.000Z")),
    ).toBe(false);
  });

  it("offers it on nothing but a booked peer session", () => {
    expect(
      canCancelPeerSession(
        { ...session, status: AppointmentStatus.Cancelled },
        now,
      ),
    ).toBe(false);
    expect(
      canCancelPeerSession(
        { ...session, kind: AppointmentKind.OfficeHours, requestId: null },
        now,
      ),
    ).toBe(false);
    // A sent request is listed under its own id; it is withdrawn, not cancelled.
    expect(
      canCancelPeerSession(
        {
          ...session,
          id: "request-1",
          status: AppointmentStatus.Pending,
        },
        now,
      ),
    ).toBe(false);
    expect(canCancelPeerSession({ ...session, id: "request-1" }, now)).toBe(
      false,
    );
  });
});

describe("CLOSED_PEER_REQUEST_STATUSES", () => {
  it("counts an ended mentorship as closed, so another mentor is offered", () => {
    expect(CLOSED_PEER_REQUEST_STATUSES).toContain(
      MentorshipRequestStatus.Cancelled,
    );
    expect(CLOSED_PEER_REQUEST_STATUSES).not.toContain(
      MentorshipRequestStatus.Accepted,
    );
  });
});

describe("nextSessionsByRequest", () => {
  const now = new Date("2026-11-09T09:00:00.000Z");
  const session = (
    requestId: string | null,
    startsAt: string,
    status = AppointmentStatus.Confirmed,
  ) => ({
    id: `meeting-${requestId ?? "none"}`,
    kind: AppointmentKind.PeerMentoring,
    side: AppointmentSide.Mentee,
    requestId,
    status,
    startsAt,
    alternative: null,
    endsAt: new Date(Date.parse(startsAt) + 30 * 60_000).toISOString(),
  });

  it("keeps each request's earliest meeting still to come", () => {
    const later = session("r1", "2026-11-14T09:00:00.000Z");
    const sooner = session("r1", "2026-11-10T09:00:00.000Z");
    const next = nextSessionsByRequest([later, sooner], now);
    expect(next.get("r1")).toBe(sooner);
  });

  it("skips cancelled, refused and past meetings, and appointments without a request", () => {
    const next = nextSessionsByRequest(
      [
        session("r1", "2026-11-10T09:00:00.000Z", AppointmentStatus.Cancelled),
        session("r2", "2026-11-10T09:00:00.000Z", AppointmentStatus.Rejected),
        session("r3", "2026-11-02T09:00:00.000Z"),
        session(null, "2026-11-10T09:00:00.000Z"),
      ],
      now,
    );
    expect(next.size).toBe(0);
  });

  it("skips a sent request's held time: it is not a meeting yet", () => {
    const held = {
      ...session("r6", "2026-11-10T09:00:00.000Z", AppointmentStatus.Pending),
      id: "r6",
    };
    expect(nextSessionsByRequest([held], now).size).toBe(0);
  });

  it("keeps a request whose asked-for time passed while the proposed time is still ahead", () => {
    const moved = {
      ...session(
        "r4",
        "2026-11-08T09:00:00.000Z",
        AppointmentStatus.AlternativeProposed,
      ),
      alternative: {
        startsAt: "2026-11-13T09:00:00.000Z",
        endsAt: "2026-11-13T09:30:00.000Z",
      },
    };
    expect(nextSessionsByRequest([moved], now).get("r4")).toBe(moved);
  });

  it("ranks a meeting with another time proposed by that time, not the asked-for one", () => {
    const moved = {
      ...session(
        "r5",
        "2026-11-10T09:00:00.000Z",
        AppointmentStatus.AlternativeProposed,
      ),
      alternative: {
        startsAt: "2026-11-14T09:00:00.000Z",
        endsAt: "2026-11-14T09:30:00.000Z",
      },
    };
    const confirmed = session("r5", "2026-11-12T09:00:00.000Z");
    expect(nextSessionsByRequest([moved, confirmed], now).get("r5")).toBe(
      confirmed,
    );
    expect(nextSessionsByRequest([confirmed, moved], now).get("r5")).toBe(
      confirmed,
    );
  });
});

describe("iskurHomeMode", () => {
  it("adds nothing for students who cannot give peer mentoring or lost the badge", () => {
    expect(iskurHomeMode(PeerMentorGateState.Hidden, false)).toBe(
      IskurHomeMode.None,
    );
    expect(iskurHomeMode(PeerMentorGateState.Revoked, true)).toBe(
      IskurHomeMode.None,
    );
  });

  it("points to the training, then the wizard, then shows the mentor blocks", () => {
    expect(iskurHomeMode(PeerMentorGateState.NoBadge, false)).toBe(
      IskurHomeMode.Training,
    );
    expect(iskurHomeMode(PeerMentorGateState.Earned, false)).toBe(
      IskurHomeMode.CreateProfile,
    );
    expect(iskurHomeMode(PeerMentorGateState.Earned, true)).toBe(
      IskurHomeMode.Mentor,
    );
  });
});

describe("filterableCategories", () => {
  const counts: Partial<Record<PeerTopicCategory, number>> = {
    [PeerTopicCategory.CareerInternship]: 3,
    [PeerTopicCategory.CampusLife]: 0,
    [PeerTopicCategory.International]: 0,
  };
  const countOf = (category: PeerTopicCategory) => counts[category];
  const listed = [
    PeerTopicCategory.CareerInternship,
    PeerTopicCategory.CampusLife,
    PeerTopicCategory.International,
    PeerTopicCategory.TechnicalDigital,
  ];

  it("leaves out the categories no mentor offers, in the catalogue's order", () => {
    expect(filterableCategories(listed, countOf, null)).toEqual([
      PeerTopicCategory.CareerInternship,
      PeerTopicCategory.TechnicalDigital,
    ]);
  });

  it("keeps the chosen category even with no mentors, so it can be cleared", () => {
    expect(
      filterableCategories(listed, countOf, PeerTopicCategory.CampusLife),
    ).toEqual([
      PeerTopicCategory.CareerInternship,
      PeerTopicCategory.CampusLife,
      PeerTopicCategory.TechnicalDigital,
    ]);
  });

  it("offers every category while the counts are unknown", () => {
    expect(filterableCategories(listed, () => undefined, null)).toEqual(listed);
  });
});

describe("iskurBadgePending", () => {
  it("is true without the badge once the gate has answered", () => {
    expect(
      iskurBadgePending({
        state: PeerMentorGateState.NoBadge,
        isLoading: false,
      }),
    ).toBe(true);
    expect(
      iskurBadgePending({
        state: PeerMentorGateState.Hidden,
        isLoading: false,
      }),
    ).toBe(true);
  });

  it("is false with the badge, after a revoke, or while loading", () => {
    expect(
      iskurBadgePending({
        state: PeerMentorGateState.Earned,
        isLoading: false,
      }),
    ).toBe(false);
    expect(
      iskurBadgePending({
        state: PeerMentorGateState.Revoked,
        isLoading: false,
      }),
    ).toBe(false);
    expect(
      iskurBadgePending({
        state: PeerMentorGateState.NoBadge,
        isLoading: true,
      }),
    ).toBe(false);
  });
});

describe("isLatePeerCancel", () => {
  const now = new Date("2026-11-09T09:00:00.000Z");

  it("is late under 24 hours before the start, and not from 24 hours on", () => {
    expect(isLatePeerCancel("2026-11-10T08:59:59.000Z", now)).toBe(true);
    expect(isLatePeerCancel("2026-11-09T09:30:00.000Z", now)).toBe(true);
    expect(isLatePeerCancel("2026-11-10T09:00:00.000Z", now)).toBe(false);
    expect(isLatePeerCancel("2026-11-12T09:00:00.000Z", now)).toBe(false);
  });
});

describe("isRecordedLateCancel", () => {
  it("counts a late flag only on a cancel that was recorded", () => {
    expect(
      isRecordedLateCancel({ cancelledAt: "2026-11-10T08:00:00Z", late: true }),
    ).toBe(true);
    expect(
      isRecordedLateCancel({
        cancelledAt: "2026-11-10T08:00:00Z",
        late: false,
      }),
    ).toBe(false);
    expect(isRecordedLateCancel({ cancelledAt: null, late: true })).toBe(false);
  });
});
