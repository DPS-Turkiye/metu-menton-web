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
};

export type ProgramStatisticsSessionCounts = {
  scheduled: number;
  held: number;
  cancelled: number;
  minutes: number;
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
  lastSessionAt: string | null;
  mentorLoad: ProgramStatisticsMentorLoad | null;
};

export type ProgramStatistics = {
  programId: string;
  summary: ProgramStatisticsSummary;
  participants: ProgramStatisticsRow[];
};
