import { PEER_TOPIC_CATEGORIES } from "@/interfaces/peer-mentoring";
import {
  IskurSummaryAccess,
  type ManagementSummary,
  type ManagementSummaryIskur,
  type ManagementSummaryPeer,
  type ManagementSummaryPeriod,
} from "@/interfaces/program-report";

export function summaryPeer(
  overrides: Partial<ManagementSummaryPeer> = {},
): ManagementSummaryPeer {
  return {
    people: {
      enrolledStudents: 40,
      activeStudents: 31,
      peerMentors: 9,
      mentorsWithSession: 7,
      newPeerMentors: 2,
      badgesEarned: 5,
    },
    activeMatches: 18,
    sessions: {
      held: 24,
      heldMinutes: 1110,
      cancelled: 3,
      noShow: 1,
      notMarked: 0,
      topics: [
        ...PEER_TOPIC_CATEGORIES.map((category, index) => ({
          category,
          sessions: index === 0 ? 20 : 0,
          minutes: index === 0 ? 930 : 0,
        })),
        { category: null, sessions: 4, minutes: 180 },
      ],
    },
    rating: { average: 4.6, ratedSessions: 12, heldSessions: 24 },
    attendance: { checkIns: 60, expected: 80, rate: 75 },
    ...overrides,
  };
}

export function summaryIskur(
  overrides: Partial<ManagementSummaryIskur> = {},
): ManagementSummaryIskur {
  return {
    hours: {
      countedTo: "2026-12-20",
      minutes: 2430,
      targetMinutes: 3000,
      studentsWithoutWorkDays: 0,
    },
    logs: { expected: 16, sent: 14, approved: 11 },
    tasks: [
      { team: "Tasarım", done: 6, open: 3, overdue: 1 },
      { team: "Yazılım", done: 0, open: 0, overdue: 0 },
    ],
    ...overrides,
  };
}

/** December 2026 up to the 25th, still running. */
export function summaryPeriod(
  overrides: Partial<ManagementSummaryPeriod> = {},
): ManagementSummaryPeriod {
  return {
    programId: "program-1",
    programName: "2026 Güz",
    from: "2026-12-01",
    to: "2026-12-31",
    countedTo: "2026-12-25",
    running: true,
    peer: summaryPeer(),
    iskurAccess: IskurSummaryAccess.Available,
    iskur: summaryIskur(),
    ...overrides,
  };
}

export function managementSummary(
  overrides: Partial<ManagementSummary> = {},
): ManagementSummary {
  const peer = summaryPeer();
  return {
    period: summaryPeriod(),
    previous: summaryPeriod({
      from: "2026-11-01",
      to: "2026-11-25",
      countedTo: "2026-11-25",
      peer: summaryPeer({
        people: { ...peer.people, enrolledStudents: null, activeStudents: 28 },
        activeMatches: 18,
        sessions: { ...peer.sessions, held: 26, heldMinutes: 1200 },
        rating: { average: 4.3, ratedSessions: 9, heldSessions: 26 },
        attendance: { checkIns: 56, expected: 80, rate: 70 },
      }),
      iskur: summaryIskur({ logs: null }),
    }),
    ...overrides,
  };
}
