import { describe, expect, it } from "vitest";

import { PeerReportStatus } from "@/interfaces/peer-reports";
import { ClientApiError } from "@/lib/client/api";
import {
  canDecide,
  groupReviewQueue,
  isAlreadyDecided,
  isReadableWeek,
  isWaitingWeek,
  meetingOfProgram,
  peerMeetingReportHref,
  peerReportsHref,
  peerWeeklyReportHref,
  programReportHref,
  REVIEW_LIST_STATUSES,
  reviewUnits,
  unitsByMentor,
  weekOfProgram,
} from "@/lib/peer-report-review";
import { ALL_UNITS, ReviewStatusFilter } from "@/types/peer-report-review";
import { iskurWorkspace } from "@test/fixtures/iskur-workspace";
import {
  reviewedReport,
  reviewQueueItem,
} from "@test/fixtures/peer-report-review";
import { completePeerMeetingReportFixture } from "@test/fixtures/peer-reports";

const ALL = { status: ReviewStatusFilter.All, unitId: ALL_UNITS };

/** iskurWorkspace() with a second unit placed first, holding Can. */
function twoUnits() {
  const workspace = iskurWorkspace();
  const [first] = workspace.units;
  if (!first) throw new Error("fixture has a unit");
  return {
    ...workspace,
    units: [
      { ...first, sortOrder: 1 },
      {
        ...first,
        id: "unit0",
        name: "Saha ve Etkinlik",
        sortOrder: 0,
        teams: [
          {
            id: "t9",
            name: "Etkinlik",
            sortOrder: 0,
            warnings: [],
            people: [
              { ...(first.teams[0]?.people[0] ?? never()), userId: "u-can" },
            ],
          },
        ],
      },
    ],
  };
}

function never(): never {
  throw new Error("fixture has a person");
}

describe("links and statuses", () => {
  it("links a weekly summary under the program, escaping both ids", () => {
    expect(peerReportsHref("p 1")).toBe(
      "/coordinator/programs/p%201/peer-reports",
    );
    expect(peerWeeklyReportHref("p1", "r/1")).toBe(
      "/coordinator/programs/p1/peer-reports/weekly/r%2F1",
    );
  });

  it("asks for every status a sent week can show", () => {
    expect([...REVIEW_LIST_STATUSES].sort()).toEqual(
      [
        PeerReportStatus.Approved,
        PeerReportStatus.InReview,
        PeerReportStatus.RevisionRequested,
      ].sort(),
    );
  });
});

describe("unitsByMentor", () => {
  it("maps every placed intern to their unit and nobody else", () => {
    const units = unitsByMentor(iskurWorkspace());
    expect(units.get("u-leader")?.name).toBe("Kreatif ve Dijital Üretim");
    expect(units.get("u-member")?.id).toBe("unit1");
    expect(units.has("u-pool")).toBe(false);
    expect(unitsByMentor(null).size).toBe(0);
  });
});

describe("groupReviewQueue", () => {
  const items = [
    reviewQueueItem(),
    reviewQueueItem({
      id: "d1",
      day: "2026-11-02",
      submittedAt: "2026-11-09T18:00:00Z",
      status: PeerReportStatus.Approved,
    }),
    reviewQueueItem({ id: "w2", mentorId: "u-can", mentorName: "Can" }),
    reviewQueueItem({
      id: "w3",
      mentorId: "u-outside",
      mentorName: "Elif",
      status: PeerReportStatus.RevisionRequested,
    }),
  ];

  it("groups by unit in the units' order, unit-less mentors last, newest first inside", () => {
    const groups = groupReviewQueue(items, twoUnits(), ALL);
    expect(groups.map((group) => group.unit?.name ?? null)).toEqual([
      "Saha ve Etkinlik",
      "Kreatif ve Dijital Üretim",
      null,
    ]);
    expect(groups[1]?.items.map((item) => item.id)).toEqual([
      items[0]?.id,
      "d1",
    ]);
    expect(groups.map((group) => group.waiting)).toEqual([1, 1, 0]);
  });

  it("filters by status and by unit, leaving out empty groups", () => {
    expect(
      groupReviewQueue(items, twoUnits(), {
        status: ReviewStatusFilter.InReview,
        unitId: "unit1",
      }).flatMap((group) => group.items.map((item) => item.id)),
    ).toEqual([items[0]?.id]);
    expect(
      groupReviewQueue(items, twoUnits(), {
        status: ReviewStatusFilter.RevisionRequested,
        unitId: ALL_UNITS,
      }).map((group) => group.unit),
    ).toEqual([null]);
    expect(
      groupReviewQueue(items, twoUnits(), {
        status: ReviewStatusFilter.Approved,
        unitId: "unit0",
      }),
    ).toEqual([]);
  });

  it("puts every report under no unit when the workspace is missing", () => {
    const groups = groupReviewQueue(items, null, ALL);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.unit).toBeNull();
    expect(groups[0]?.items).toHaveLength(4);
  });
});

describe("reviewUnits", () => {
  it("offers the workspace's units in their order", () => {
    expect(reviewUnits(twoUnits()).map((unit) => unit.id)).toEqual([
      "unit0",
      "unit1",
    ]);
    expect(reviewUnits(null)).toEqual([]);
  });
});

describe("decisions", () => {
  it("only a week in review waits for and takes a decision", () => {
    expect(isWaitingWeek(reviewQueueItem())).toBe(true);
    expect(
      isWaitingWeek(reviewQueueItem({ status: PeerReportStatus.Approved })),
    ).toBe(false);
    expect(canDecide(reviewedReport().weekly)).toBe(true);
    expect(canDecide(reviewedReport(PeerReportStatus.Approved).weekly)).toBe(
      false,
    );
    expect(canDecide(null)).toBe(false);
  });

  it("keeps a week sent back closed until its mentor sends it again", () => {
    expect(isReadableWeek(reviewQueueItem())).toBe(true);
    expect(
      isReadableWeek(reviewQueueItem({ status: PeerReportStatus.Approved })),
    ).toBe(true);
    expect(
      isReadableWeek(
        reviewQueueItem({ status: PeerReportStatus.RevisionRequested }),
      ),
    ).toBe(false);
  });

  it("reads only a 409 as decided by someone else", () => {
    expect(isAlreadyDecided(new ClientApiError("Conflict", 409))).toBe(true);
    expect(isAlreadyDecided(new ClientApiError("Down", 500))).toBe(false);
    expect(isAlreadyDecided(new Error("x"))).toBe(false);
  });
});

describe("weekOfProgram", () => {
  it("gives the week only inside its own program", () => {
    const report = reviewedReport();
    expect(weekOfProgram(report, report.programId)).toBe(report.weekly);
    expect(weekOfProgram(report, "other-program")).toBeNull();
    expect(weekOfProgram({ ...report, weekly: null }, report.programId)).toBe(
      null,
    );
    expect(weekOfProgram(null, report.programId)).toBeNull();
  });
});

describe("meetingOfProgram", () => {
  it("gives the meeting report only inside its own program", () => {
    const meeting = completePeerMeetingReportFixture();
    const report = { ...reviewedReport(), weekly: null, meeting };
    expect(meetingOfProgram(report, report.programId)).toBe(meeting);
    expect(meetingOfProgram(report, "other-program")).toBeNull();
    expect(meetingOfProgram(reviewedReport(), report.programId)).toBeNull();
    expect(meetingOfProgram(null, report.programId)).toBeNull();
  });
});

describe("meeting report links", () => {
  it("opens the report under the program's reports and goes back to Program raporu", () => {
    expect(peerMeetingReportHref("p 1", "r/1")).toBe(
      "/coordinator/programs/p%201/peer-reports/meetings/r%2F1",
    );
    expect(programReportHref("p 1")).toBe("/coordinator/programs/p%201/report");
  });
});
