import { describe, expect, it } from "vitest";

import { PeerReportKind } from "@/interfaces/peer-report-review";
import { PeerReportStatus } from "@/interfaces/peer-reports";
import {
  canDecide,
  groupReviewQueue,
  isWaitingWeek,
  kindFromSlug,
  peerReportHref,
  peerReportsHref,
  reviewedFacts,
  reviewUnits,
  unitsByMentor,
} from "@/lib/peer-report-review";
import { ALL_UNITS, ReviewStatusFilter } from "@/types/peer-report-review";
import { iskurWorkspace } from "@test/fixtures/iskur-workspace";
import {
  reviewedReport,
  reviewQueueItem,
} from "@test/fixtures/peer-report-review";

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

describe("kind slugs and links", () => {
  it("round-trips each kind through its URL slug and refuses others", () => {
    expect(kindFromSlug("weekly")).toBe(PeerReportKind.Weekly);
    expect(kindFromSlug("daily")).toBe(PeerReportKind.Daily);
    expect(kindFromSlug("meeting")).toBe(PeerReportKind.Meeting);
    expect(kindFromSlug("WEEKLY")).toBeNull();
    expect(peerReportsHref("p 1")).toBe(
      "/coordinator/programs/p%201/peer-reports",
    );
    expect(peerReportHref("p1", PeerReportKind.Daily, "r/1")).toBe(
      "/coordinator/programs/p1/peer-reports/daily/r%2F1",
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
      kind: PeerReportKind.Daily,
      day: "2026-11-12",
      submittedAt: "2026-11-12T18:00:00Z",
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
  it("only a weekly summary in review waits for and takes a decision", () => {
    expect(isWaitingWeek(reviewQueueItem())).toBe(true);
    expect(isWaitingWeek(reviewQueueItem({ kind: PeerReportKind.Daily }))).toBe(
      false,
    );
    expect(canDecide(reviewedReport(PeerReportKind.Weekly))).toBe(true);
    expect(
      canDecide(
        reviewedReport(PeerReportKind.Weekly, PeerReportStatus.Approved),
      ),
    ).toBe(false);
    expect(canDecide(reviewedReport(PeerReportKind.Daily))).toBe(false);
  });
});

describe("reviewedFacts", () => {
  it("reads the status, day and sending time of whichever body is set", () => {
    expect(reviewedFacts(reviewedReport(PeerReportKind.Weekly))).toMatchObject({
      status: PeerReportStatus.InReview,
      day: "2026-11-09",
      submittedAt: "2026-11-16T09:00:00Z",
    });
    expect(reviewedFacts(reviewedReport(PeerReportKind.Daily)).day).toBe(
      "2026-11-12",
    );
    const meeting = reviewedReport(PeerReportKind.Meeting);
    expect(reviewedFacts(meeting).day).toBe(meeting.meeting?.scheduledAt);
    expect(
      reviewedFacts({ ...reviewedReport(PeerReportKind.Weekly), weekly: null }),
    ).toEqual({
      status: null,
      day: null,
      submittedAt: null,
      revisionNote: null,
    });
  });
});
