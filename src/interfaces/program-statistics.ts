export enum ProgramParticipantRole {
  Student = "STUDENT",
  PeerMentor = "PEER_MENTOR",
}

export type ProgramStatisticsSummary = {
  totalParticipants: number;
  studentCount: number;
  peerMentorCount: number;
  requestsSent: number;
  requestsAccepted: number;
  requestsDeclined: number;
  requestsOpen: number;
  /** Matches a coordinator made by hand; they are not in the requests sent. */
  requestsHandMatched: number;
  sessionsScheduled: number;
  sessionsHeld: number;
  sessionsCancelled: number;
  totalMinutes: number;
};

export type ProgramStatisticsRequestCounts = {
  sent: number;
  accepted: number;
  declined: number;
  open: number;
  /** Matches a coordinator made for this person by hand; not counted as sent. */
  handMatched: number;
};

export type ProgramStatisticsSessionCounts = {
  scheduled: number;
  held: number;
  cancelled: number;
  minutes: number;
};

/**
 * Booked sessions on each side: held, still to come or past and not yet marked. Cancelled sessions and those marked
 * "Gelmedi" are left out, so a zero means the person has had no mentoring on that side.
 */
export type ProgramStatisticsMentoring = {
  sessionsTaken: number;
  sessionsGiven: number;
};

/** Who the statistics list and its export narrow to by mentoring activity; mirrors the backend's filter. */
export enum ParticipantActivityFilter {
  All = "ALL",
  NotTaking = "NOT_TAKING",
  NotGiving = "NOT_GIVING",
  Neither = "NEITHER",
}

/** The statistics export's optional query: absent means everyone. */
export type ProgramStatisticsExportFilter = {
  role?: ProgramParticipantRole;
  activity?: ParticipantActivityFilter;
};

export type ProgramStatisticsMentorLoad = {
  activeMentees: number;
  menteeCapacity: number | null;
  openIncomingRequests: number;
  acceptingRequests: boolean;
};

export type ProgramStatisticsRow = {
  userId: string;
  fullName: string;
  email: string;
  department: string | null;
  role: ProgramParticipantRole;
  requests: ProgramStatisticsRequestCounts;
  sessions: ProgramStatisticsSessionCounts;
  mentoring: ProgramStatisticsMentoring;
  lastSessionAt: string | null;
  mentorLoad: ProgramStatisticsMentorLoad | null;
};

export type ProgramStatistics = {
  programId: string;
  summary: ProgramStatisticsSummary;
  participants: ProgramStatisticsRow[];
};
