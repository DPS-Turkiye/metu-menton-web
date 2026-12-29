import type { PeerTopicCategory } from "@/interfaces/peer-mentoring";

/**
 * Mentorluk Ver's tabs once the peer mentor's profile is published (Figma 7.1, 7.3, 7.7), plus Faaliyet Raporum for
 * the reports every peer mentor writes. The value is the URL's `tab`, so report links (`tab=report`) land on it.
 */
export enum PeerGiveTab {
  Requests = "requests",
  Mentees = "mentees",
  Report = "report",
  Availability = "availability",
  Profile = "profile",
}

/** Why a peer mentor declines a request (Figma 7.1); its text goes to the student. */
export enum PeerDeclineReason {
  Times = "times",
  Topic = "topic",
  Capacity = "capacity",
}

/** What the "Kapasiten" card says under the bar. */
export enum PeerCapacityNote {
  /** No capacity set: requests keep coming. */
  Unset = "unset",
  Open = "open",
  /** One place left: accepting the next request fills it. */
  LastPlace = "lastPlace",
  Full = "full",
}

/** "Rozet durumun" before the badge (Figma 6.2). */
export enum PeerBadgeProgress {
  Todo = "todo",
  /** The student said they finished; the coordinator decides. */
  Pending = "pending",
  Retake = "retake",
}

/** "Mentor olma adımları", in order; the Mentorluk Ver screens mark where the student is. */
export enum PeerMentorJourneyStep {
  EarnBadge = "earnBadge",
  BadgeVerified = "badgeVerified",
  CreateProfile = "createProfile",
  Published = "published",
}

/** The Mentorluk Al side's tabs. */
export enum PeerTakeTab {
  Discover = "discover",
  Mine = "mine",
}

/** "Bana uygun mentoru bul", in order. The value is the step's message key. */
export enum PeerMatchStep {
  Topic = "topic",
  When = "when",
}

/** The student's answers, kept in the URL only. */
export type PeerMatchAnswers = {
  topic: PeerTopicCategory;
  subTopics: string[];
  thisWeek: boolean;
};

/** The answers while the questions are open: the topic may still be missing. */
export type PeerMatchDraft = Omit<PeerMatchAnswers, "topic"> & {
  topic: PeerTopicCategory | null;
};

/** A category's or sub-topic's names by its id, one per language. */
export type PeerTopicNames = Record<string, readonly string[]>;

/** Whether the student can send a mentor a request now. */
export enum PeerRequestAvailability {
  Open = "open",
  /** A request to this mentor is still open. */
  Requested = "requested",
  /** This mentor already mentors the student (an accepted request). */
  Mentoring = "mentoring",
  /** The coordinator has not opened the program's requests yet. */
  Closed = "closed",
  /** Every place is taken. */
  /** The mentor takes no new requests for now. */
  Paused = "paused",
  Full = "full",
}

/**
 * What an accepted peer match offers next: its upcoming session, a time still waiting for answers, or booking the next
 * session ("Randevu al"). Waiting while the sessions load, so no booking button flashes up first.
 */
export enum PeerMatchNextStep {
  SeeAppointment = "see-appointment",
  SeeProposal = "see-proposal",
  Book = "book",
  Waiting = "waiting",
}

/** Why an experience card can't be saved yet. */
export enum ExperienceCardProblem {
  Title = "title",
  Organization = "organization",
  Start = "start",
  /** A browser without a month picker shows a text box, where anything can be typed. */
  Month = "month",
  EndBeforeStart = "endBeforeStart",
}

/** The "Yeni deneyim" form as typed; months as "yyyy-MM" (a month input's value). */
export type ExperienceCardForm = {
  title: string;
  organization: string;
  startedOn: string;
  endedOn: string;
  summary: string;
};

/** What the İŞKUR home adds next to the shared student home. */
export enum IskurHomeMode {
  /** Not an İŞKUR student nor a peer mentor (or the badge was taken back): the shared home only. */
  None = "none",
  /** No badge yet: a card pointing to the training. */
  Training = "training",
  /** Badge earned, profile not published yet: a card pointing to the wizard. */
  CreateProfile = "createProfile",
  /** A published peer mentor: "Mentorluk verdiğim" and "Mentor profilin". */
  Mentor = "mentor",
}
