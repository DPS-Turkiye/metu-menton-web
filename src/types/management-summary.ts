/** The numbers of the Yönetim özeti; the values are keys of `programReport.summary.tiles` and `.rules`. */
export enum SummaryNumber {
  EnrolledStudents = "enrolledStudents",
  ActiveStudents = "activeStudents",
  PeerMentors = "peerMentors",
  MentorsWithSession = "mentorsWithSession",
  ActiveMatches = "activeMatches",
  SessionsHeld = "sessionsHeld",
  SessionHours = "sessionHours",
  Cancelled = "cancelled",
  NoShow = "noShow",
  NotMarked = "notMarked",
  Rating = "rating",
  Attendance = "attendance",
  NewPeerMentors = "newPeerMentors",
  Badges = "badges",
  TeamHours = "teamHours",
  WeeklyLogs = "weeklyLogs",
}

/** What a number counts, so it is written the right way. */
export enum SummaryUnit {
  Count = "COUNT",
  Hours = "HOURS",
  Score = "SCORE",
  Percent = "PERCENT",
}

/** Which way a number went; the values are keys of `programReport.summary.change`. */
export enum ChangeDirection {
  Up = "up",
  Down = "down",
  Same = "same",
}

export type SummaryChange = { direction: ChangeDirection; amount: number };

export type SummaryTile = {
  id: SummaryNumber;
  unit: SummaryUnit;
  /** Null when it is not known. */
  value: number | null;
  /** Null when either side is not known, or there is no period before. */
  change: SummaryChange | null;
};

export type DayRange = { from: string; to: string };

/** The dates a summary's periods come from; one may be missing. */
export type SummaryProgramDates = {
  startDate?: string | null;
  endDate?: string | null;
};
