import type { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import type { PeerMeetingFormat } from "@/interfaces/peer-reports";

/**
 * One appointment as both ODTÜ workspaces list it: a peer-mentoring session or an Office Hours
 * slot. The board's five statuses plus two end states: a request nobody answered in time
 * (Expired) and one the student took back before an answer (Withdrawn).
 */
export enum AppointmentStatus {
  Pending = "PENDING",
  Confirmed = "CONFIRMED",
  Rejected = "REJECTED",
  AlternativeProposed = "ALTERNATIVE_PROPOSED",
  Cancelled = "CANCELLED",
  Expired = "EXPIRED",
  Withdrawn = "WITHDRAWN",
}

export enum AppointmentKind {
  PeerMentoring = "PEER_MENTORING",
  OfficeHours = "OFFICE_HOURS",
}

/** Which side of a peer-mentoring appointment the viewer is on; read from the record, not the account. */
export enum AppointmentSide {
  Mentor = "MENTOR",
  Mentee = "MENTEE",
}

export type AppointmentTime = {
  startsAt: string;
  endsAt: string;
};

export type AppointmentCounterpart = {
  userId: string;
  fullName: string;
  /** Academic title for an academician (e.g. "Dr. Öğr. Üyesi"); null for a student. */
  title: string | null;
  department: string | null;
};

/**
 * A peer session's recording as the viewer's side sees it. `changeable`: the viewer may give or take back consent now
 * (before the start, until the bot joins). The bot is sent only while both `mine` and `theirs` are true.
 */
export type AppointmentRecording = {
  /** The viewer may give or take back consent now: before the start, until the bot joins. */
  changeable: boolean;
  /** The session falls inside the recording bot's hours, so it can be recorded at all. */
  withinHours: boolean;
  /** Another meeting near its time uses the same Meet link, so it can't be recorded until it has its own. */
  sharedRoom: boolean;
  mine: boolean;
  theirs: boolean;
  transcriptReady: boolean;
  reportReady: boolean;
  /** Both agreed, the session is over and no transcript came: the bot couldn't join or record it. */
  missed: boolean;
  /** The retention period is over, so anything recorded has been deleted. */
  expired: boolean;
  /** The bot is in the room, and either person may send it out. */
  stoppable: boolean;
  /** One of the two stopped the bot; what it heard until then is kept. */
  stopped: boolean;
  /** Either person may delete the recording. */
  deletable: boolean;
  /** One of the two deleted the recording, so nothing of it is shown. */
  deleted: boolean;
  /** The provider couldn't hand the transcript over yet; it is asked for again over the next days. */
  transcriptRetrying: boolean;
  /** Asking for the transcript was given up, about five days after the session. */
  transcriptFailed: boolean;
};

/**
 * How a peer session went, as far as anyone said. `heldAt`: the mentor's "Görüşme yapıldı"; `noShowAt`: the mentor's
 * "Gelmedi" (never both). `rated`: the viewer has rated the session, which they may do once. `reportSent`: the
 * mentor's report on it is sent (in review or approved); sending it marked the session held for good.
 */
export type AppointmentOutcome = {
  heldAt: string | null;
  noShowAt: string | null;
  rated: boolean;
  reportSent: boolean;
};

export type Appointment = AppointmentTime & {
  id: string;
  /** The peer-mentoring request the session was booked on; null for Office Hours. */
  requestId: string | null;
  kind: AppointmentKind;
  side: AppointmentSide;
  status: AppointmentStatus;
  /** The peer-mentoring category; null for Office Hours. */
  category: PeerTopicCategory | null;
  topic: string;
  counterpart: AppointmentCounterpart;
  place: string | null;
  onlineUrl: string | null;
  /** Online or face to face, when the session names one (peer sessions since the choice existed); null otherwise. */
  format: PeerMeetingFormat | null;
  /** Set while the status is AlternativeProposed: the time the other side offered instead. */
  alternative: AppointmentTime | null;
  /** Office Hours: every time the academician offered (up to three); `alternative` is the first of them. */
  alternatives?: AppointmentTime[] | undefined;
  /** Why it was rejected, or why it was called off when cancelled. */
  rejectReason: string | null;
  /** Office Hours: the academician's question, or the note they sent with the times they offered. */
  counterpartMessage?: string | null | undefined;
  /**
   * Office Hours: whether the student may take an offered time or withdraw, as the backend allows it. Absent where
   * there is no such list (the sample data); the screens then go by the status.
   */
  canAcceptAlternative?: boolean | undefined;
  canWithdraw?: boolean | undefined;
  /** Office Hours: whether the backend lets the student call off the booked meeting. Absent means no. */
  canCancel?: boolean | undefined;
  /** Peer sessions: null where the session can't be recorded and nothing recorded is stored; absent for Office Hours. */
  recording?: AppointmentRecording | null | undefined;
  /** Peer sessions: null for a sent request that is not a session yet; absent for Office Hours and older backends. */
  outcome?: AppointmentOutcome | null | undefined;
};
