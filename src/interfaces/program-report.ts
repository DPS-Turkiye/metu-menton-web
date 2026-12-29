import type { PageResponse } from "@/interfaces/page-response";
import type {
  PeerSessionCancelCategory,
  PeerTopicCategory,
} from "@/interfaces/peer-mentoring";
import type { PeerMeetingFormat } from "@/interfaces/peer-reports";

/** Mentees' post-meeting ratings for a program, as numbers only. Averages are null until someone rates. */
export type ProgramMeetingRatings = {
  programId: string;
  heldMeetingCount: number;
  ratedMeetingCount: number;
  feedbackCount: number;
  average: number | null;
  /** In the order of MEETING_FEEDBACK_QUESTIONS. */
  questionAverages: (number | null)[];
  /** How many answers were 1, 2, 3, 4 and 5. */
  distribution: number[];
};

/** Which side of the meeting wrote a feedback: its mentor, or someone from the mentored team. */
export enum MeetingFeedbackSide {
  Mentor = "MENTOR",
  Mentee = "MENTEE",
}

/** One post-meeting feedback in the program report: who rated whom, for which meeting. */
export type ProgramMeetingFeedback = {
  id: string;
  meetingAt: string;
  meetingTitle: string | null;
  mentorName: string | null;
  organizationName: string;
  authorName: string;
  side: MeetingFeedbackSide;
  /** Mentee: in the order of MEETING_FEEDBACK_QUESTIONS. Mentor: preparedness, then outcome clarity. */
  ratings: number[];
  qualities: string[];
  /** The free-text note; null when none was written. */
  note: string | null;
  submittedAt: string;
};

export enum SessionsExportFormat {
  Csv = "CSV",
  Xlsx = "XLSX",
}

/** The files of a management summary; mirrors the backend's ManagementSummaryExport.Format. */
export enum SummaryExportFormat {
  Xlsx = "XLSX",
  Pdf = "PDF",
}

/** One mentor, or one team (in an individual program, one student). */
export type ProgramSessionsRow = {
  id: string;
  name: string | null;
  /** A team lists every member, comma-separated. */
  email: string | null;
  sessions: number;
  minutes: number;
  days: number;
};

/** Meetings the mentors confirmed as held between two yyyy-mm-dd days, both inclusive. */
export type ProgramSessions = {
  programId: string;
  from: string;
  to: string;
  mentors: ProgramSessionsRow[];
  students: ProgramSessionsRow[];
};

/**
 * One peer session of the program that was called off. The cancel fields are null for a session cancelled before they
 * were kept, or whose canceller's account was erased; late is then false and means nothing.
 */
export type ProgramCancelledSession = {
  meetingId: string;
  scheduledAt: string;
  durationMinutes: number;
  mentorName: string | null;
  /** The student who asked for the mentoring. */
  menteeName: string | null;
  cancelledAt: string | null;
  cancelledByName: string | null;
  category: PeerSessionCancelCategory | null;
  /** The canceller's note; only the program's coordinators and admins get it. */
  note: string | null;
  late: boolean;
};

/** Peer sessions called off that were to start between two yyyy-mm-dd days, both inclusive, latest first. */
export type ProgramCancelledSessions = {
  programId: string;
  from: string;
  to: string;
  sessions: ProgramCancelledSession[];
};

/** Mirrors the backend PeerSessionState: where a peer session stands, for the Görüşmeler list. */
export enum PeerSessionState {
  Planned = "PLANNED",
  Held = "HELD",
  NoShow = "NO_SHOW",
  /** Its time has passed and the mentor has not said whether it was held. */
  Unmarked = "UNMARKED",
  Cancelled = "CANCELLED",
}

export type ProgramPeerSessionPerson = { id: string; name: string };

/** One peer session; no free text of either student is in it. */
export type ProgramPeerSessionRow = {
  meetingId: string;
  scheduledAt: string;
  durationMinutes: number;
  format: PeerMeetingFormat | null;
  category: PeerTopicCategory | null;
  /** Null when the mentor's account was erased. */
  mentor: ProgramPeerSessionPerson | null;
  mentee: ProgramPeerSessionPerson;
  state: PeerSessionState;
  /** The mentee's score, 1–5 to one decimal; null until they rate it. */
  rating: number | null;
};

/** Where a session's meeting report stands for the staff member who opened it; mirrors the backend's PeerSessionReportState. */
export enum PeerSessionReportState {
  /** Cancelled, missed, or not started yet, with no sent report: none is expected. */
  NotExpected = "NOT_EXPECTED",
  /** No report yet, a draft, or one back with its mentor for changes. */
  NotSent = "NOT_SENT",
  /** Sent, but only the week is reviewed: it opens once its week's summary is sent. */
  WithWeeklySummary = "WITH_WEEKLY_SUMMARY",
  /** Sent, but it doesn't open on this program's page: filed under another program or none, or its week was. */
  OutsideProgram = "OUTSIDE_PROGRAM",
  Readable = "READABLE",
  /** The viewer mentored the session: nobody reviews their own reports. */
  OwnReport = "OWN_REPORT",
}

/** One peer session as Görüşmeler opens it; `reportId` is set only when the report is readable. */
export type ProgramPeerSessionDetail = {
  session: ProgramPeerSessionRow;
  report: PeerSessionReportState;
  reportId: string | null;
};

/** The program's peer sessions between two yyyy-mm-dd days, latest first, a page at a time. */
export type ProgramPeerSessions = {
  programId: string;
  from: string;
  to: string;
  sessions: PageResponse<ProgramPeerSessionRow>;
  /** Everyone in a session of these days, whatever the other filters, to filter by. */
  mentors: ProgramPeerSessionPerson[];
  mentees: ProgramPeerSessionPerson[];
};

/** The list's filters; an empty id, or a null state, matches everyone. */
export type ProgramPeerSessionsFilter = {
  from: string;
  to: string;
  mentorId: string;
  menteeId: string;
  state: PeerSessionState | null;
};

/** Why a management summary may come without the program's İŞKUR numbers; mirrors the backend's IskurSummaryAccess. */
export enum IskurSummaryAccess {
  Available = "AVAILABLE",
  /** The program runs İŞKUR, but the reader does not run all of it. */
  NotAvailableToYou = "NOT_AVAILABLE_TO_YOU",
  NotInProgram = "NOT_IN_PROGRAM",
}

/** The peer mentoring side of a management summary. A null number is not known; 0 means there were none. */
export type ManagementSummaryPeer = {
  people: {
    /** Peer mentors included; null when the period has no today in it. */
    enrolledStudents: number | null;
    activeStudents: number;
    peerMentors: number;
    mentorsWithSession: number;
    newPeerMentors: number;
    badgesEarned: number;
  };
  activeMatches: number;
  sessions: {
    held: number;
    heldMinutes: number;
    cancelled: number;
    noShow: number;
    notMarked: number;
    /** Every category and one without (null); they add up to the held sessions. */
    topics: {
      category: PeerTopicCategory | null;
      sessions: number;
      minutes: number;
    }[];
  };
  /** The average is null while too few sessions are rated. */
  rating: {
    average: number | null;
    ratedSessions: number;
    heldSessions: number;
  };
  /** Expected and rate (percent) are null when who was expected is not known. */
  attendance: {
    checkIns: number;
    expected: number | null;
    rate: number | null;
  };
};

export type ManagementSummaryIskur = {
  /** Null until a week of a running period has finished. */
  hours: {
    /** The last day of both numbers. */
    countedTo: string;
    minutes: number;
    targetMinutes: number | null;
    studentsWithoutWorkDays: number;
  } | null;
  /** Null when no weekly log was due. */
  logs: { expected: number; sent: number; approved: number } | null;
  tasks: { team: string; done: number; open: number; overdue: number }[];
};

export type ManagementSummaryPeriod = {
  programId: string;
  programName: string;
  from: string;
  to: string;
  /** The last day counted: today in a running period, null before it begins. */
  countedTo: string | null;
  running: boolean;
  /** Null when the period lies outside the program's dates or has not begun. */
  peer: ManagementSummaryPeer | null;
  iskurAccess: IskurSummaryAccess;
  iskur: ManagementSummaryIskur | null;
};

/** A program's totals for a period, and for the one before it (null when there is nothing to compare with). */
export type ManagementSummary = {
  period: ManagementSummaryPeriod;
  previous: ManagementSummaryPeriod | null;
};
