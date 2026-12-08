import type { PeerSessionCancelCategory } from "@/interfaces/peer-mentoring";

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
 * One meeting of the program that was called off. The cancel fields are null for a meeting cancelled before they
 * were kept, or whose canceller's account was erased; late is then false and means nothing.
 */
export type ProgramCancelledSession = {
  meetingId: string;
  scheduledAt: string;
  durationMinutes: number;
  mentorName: string | null;
  /** The student who asked for the mentoring (a team's name for a team meeting). */
  menteeName: string | null;
  cancelledAt: string | null;
  cancelledByName: string | null;
  category: PeerSessionCancelCategory | null;
  /** The canceller's note; only the program's coordinators and admins get it. */
  note: string | null;
  late: boolean;
};

/** Meetings called off that were to start between two yyyy-mm-dd days, both inclusive, latest first. */
export type ProgramCancelledSessions = {
  programId: string;
  from: string;
  to: string;
  sessions: ProgramCancelledSession[];
};
