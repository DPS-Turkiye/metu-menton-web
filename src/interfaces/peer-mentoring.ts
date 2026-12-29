import type { PublicBadge } from "@/interfaces/badges";
import type { AdviseeProfile } from "@/interfaces/institution";
import type { MentorAvailabilityRule } from "@/interfaces/mentor";
import type { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import type { PeerMeetingFormat } from "@/interfaces/peer-reports";

/**
 * Why a peer session was called off; mirrors the backend. A student picks one of the first four (no health category,
 * on purpose); MentoringEnded marks the sessions cancelled along with their mentoring.
 */
export enum PeerSessionCancelCategory {
  ExamOrClass = "EXAM_OR_CLASS",
  Personal = "PERSONAL",
  MentorUnavailable = "MENTOR_UNAVAILABLE",
  Other = "OTHER",
  MentoringEnded = "MENTORING_ENDED",
}

/** What cancelling one peer session sends: the category is required, the note is only for the program's staff. */
export type PeerSessionCancellation = {
  category: PeerSessionCancelCategory;
  note: string | null;
};

/** The board's eight peer-mentoring categories; the coordinator decides which are active. */
export enum PeerTopicCategory {
  AcademicDevelopment = "ACADEMIC_DEVELOPMENT",
  CareerInternship = "CAREER_INTERNSHIP",
  TechnicalDigital = "TECHNICAL_DIGITAL",
  ResearchAcademicCareer = "RESEARCH_ACADEMIC_CAREER",
  Entrepreneurship = "ENTREPRENEURSHIP",
  CampusLife = "CAMPUS_LIFE",
  PersonalProfessional = "PERSONAL_PROFESSIONAL",
  International = "INTERNATIONAL",
}

export const PEER_TOPIC_CATEGORIES = Object.values(PeerTopicCategory);

/** How far a peer mentor goes in one of their categories (the wizard's Temel / Orta / İleri). */
export enum PeerTopicLevel {
  Basic = "BASIC",
  Intermediate = "INTERMEDIATE",
  Advanced = "ADVANCED",
}

export const PEER_TOPIC_LEVELS = Object.values(PeerTopicLevel);

/** An optional level for some of the mentor's categories. */
export type PeerTopicLevels = Partial<
  Record<PeerTopicCategory, PeerTopicLevel>
>;

/** What an experience card is; the wizard has no field for it yet, so it sends Other. */
export enum PeerExperienceKind {
  Internship = "INTERNSHIP",
  Club = "CLUB",
  Job = "JOB",
  Other = "OTHER",
}

/**
 * One experience card on a peer mentor's profile; months as "yyyy-MM", no end while it goes on. Older experience rows
 * come back without a start month; the wizard asks for one before the card can be published again.
 */
export type PeerExperienceCard = {
  kind: PeerExperienceKind;
  title: string;
  organization: string | null;
  startedOn: string | null;
  endedOn: string | null;
  summary: string | null;
};

/** A peer program's active categories (none until its coordinator turns them on). */
export type ProgramPeerCategories = {
  programId: string;
  active: PeerTopicCategory[];
};

/**
 * A peer mentor of the student's own program, as the student sees them
 * (`GET /api/peer-mentoring/mentors?category=&q=`, the student left out).
 */
export type PeerMentorCard = {
  mentorId: string;
  fullName: string;
  department: string | null;
  classYear: number | null;
  categories: PeerTopicCategory[];
  /** Sub-topic ids from the interest catalogue. */
  subTopics: string[];
  /** The mentor's own "neye yardım edebilirim" text. */
  helpWith: string;
  /** "Neden önerildi?" lines from the student matching. */
  recommendationReasons: string[];
  /** No new mentee while every place is taken. */
  capacityFull: boolean;
  /** Off while the mentor takes no new requests ("Şu an yeni mentee almıyor"). */
  acceptingRequests: boolean;
  /** Active badges; a card shows the achievements. */
  badges: PublicBadge[];
  /** A free slot in the coming seven days ("Bu hafta müsait"). */
  availableThisWeek: boolean;
  /** Where the mentor meets face to face, so the student may pick "Yüz yüze"; null: online only. */
  meetingPlace: string | null;
};

export type PeerMentorFilter = {
  category: PeerTopicCategory | null;
  query: string;
  /** A sub-topic id from the interest catalogue; left out, any. */
  subTopic?: string | null;
  /** Only mentors with a free slot in the coming seven days. */
  availableThisWeek?: boolean;
};

/**
 * One peer mentor's profile page (`GET /api/peer-mentoring/mentors/{id}`): the card plus what the wizard published
 * and the weekly hours. 404 for anyone the student's directory doesn't list.
 */
export type PeerMentorDetail = PeerMentorCard & {
  strongCourses: string[];
  projects: string[];
  erasmus: string | null;
  /** Only ever an http(s) link. */
  linkedinUrl: string | null;
  weeklyHours: MentorAvailabilityRule[];
  levels: PeerTopicLevels;
  experiences: PeerExperienceCard[];
};

/** A mentor found for a topic, with what their public profile says about it. */
export type PeerMentorMatch = {
  mentor: PeerMentorCard;
  /** The asked sub-topics this mentor offers. */
  subTopics: string[];
  /** The level the mentor gave themselves in the topic. */
  level: PeerTopicLevel | null;
};

/**
 * "Bana uygun mentoru bul" (`GET /api/peer-mentoring/match`): the best few of the student's program, best first,
 * without the mentors a request would not go through to.
 */
export type PeerMentorMatches = {
  /** How many match in all; `mentors` holds only the best of them. */
  total: number;
  mentors: PeerMentorMatch[];
  /** The other topics with a mentor this student could ask now. */
  otherTopics: PeerCategoryCount[];
};

/** Whether the student's program takes mentoring requests now; its coordinator opens them. */
export type PeerRequestWindow = { open: boolean };

/** How many of the program's peer mentors offer an active category (`GET /api/peer-mentoring/mentor-counts`). */
export type PeerCategoryCount = {
  category: PeerTopicCategory;
  mentorCount: number;
};

export type PeerMentoringPerson = {
  userId: string;
  fullName: string;
  department: string | null;
};

/**
 * A student as the peer mentor they asked sees them (`GET /api/peer-mentoring/mentees/{id}`): what Profilim tells
 * students it shares. 404 for anyone whose request to this mentor isn't open or accepted.
 */
export type PeerMenteeProfile = AdviseeProfile & {
  mentee: PeerMentoringPerson;
};

/** What withdrawing a sent request needs: its id, and the mentor's name for the confirmation. */
export type WithdrawablePeerRequest = Pick<PeerMentoringRequest, "id"> & {
  mentor: Pick<PeerMentoringPerson, "fullName">;
};

/**
 * A peer-mentoring request (`GET /api/peer-mentoring/requests?as=MENTEE|MENTOR`): people only,
 * never a team (the student's hidden personal team is not shown).
 */
export type PeerMentoringRequest = {
  id: string;
  mentor: PeerMentoringPerson;
  mentee: PeerMentoringPerson;
  category: PeerTopicCategory;
  message: string;
  status: MentorshipRequestStatus;
  createdAt: string;
  /** When the mentor accepted: the mentorship's start; null until then. */
  acceptedAt: string | null;
  /**
   * The first meeting's time the student picked when sending; held while the request is open and booked when the
   * mentor accepts. Null on requests sent before a time was required.
   */
  proposedStartsAt: string | null;
  /** Online or face to face, as the student picked; null on requests sent before the choice existed. */
  format: PeerMeetingFormat | null;
  /** Set once either student ended the mentoring (status CANCELLED); null otherwise. */
  cancellation: PeerMentoringCancellation | null;
};

/** Who ended an accepted peer mentoring, when, and the reason they gave, if any. */
export type PeerMentoringCancellation = {
  /** Null only when that account is gone. */
  byUserId: string | null;
  at: string;
  reason: string | null;
};

/**
 * `POST /api/peer-mentoring/requests`; the message is 20–1000 characters and `slotId` one of the mentor's free slots
 * (`GET /api/peer-mentoring/mentors/{id}/slots`).
 */
export type CreatePeerMentoringRequestInput = {
  mentorId: string;
  category: PeerTopicCategory;
  message: string;
  slotId: string;
  /** Face to face only when the mentor names a place (`meetingPlace`). */
  format: PeerMeetingFormat;
};

/**
 * Where a student stands on the Mentorluk Ver side. Hidden: not a peer mentor, not in İŞKUR and no training open to
 * them (no tab). NoBadge: an İŞKUR student, or any student who may take their program's training, without the Akran
 * Mentoru badge ("Rozet Yok"). Earned: the badge or MENTOR is held.
 * Revoked: the badge was taken back or expired, so MENTOR is gone (D4 seam, see lib/peer-mentoring.ts).
 */
export enum PeerMentorGateState {
  Hidden = "HIDDEN",
  NoBadge = "NO_BADGE",
  Earned = "EARNED",
  Revoked = "REVOKED",
}

/** The peer mentor's own published profile (`GET /api/peer-mentoring/profile`, 404 before publishing). */
export type PeerMentorProfile = {
  categories: PeerTopicCategory[];
  subTopics: string[];
  strongCourses: string[];
  projects: string[];
  erasmus: string | null;
  helpWith: string;
  linkedinUrl: string | null;
  department: string | null;
  classYear: number | null;
  menteeCapacity: number | null;
  acceptingRequests: boolean;
  /** Levels for the categories on show. */
  levels: PeerTopicLevels;
  experiences: PeerExperienceCard[];
  /** Where the mentor meets face to face; null when they meet online only. */
  meetingPlace: string | null;
};

/** "Kapasitem" (`PUT /api/peer-mentoring/profile/intake`); a null capacity keeps the saved one. */
export type SavePeerMentorIntakeInput = {
  menteeCapacity: number | null;
  acceptingRequests: boolean;
};

/** The wizard's answers (`PUT /api/peer-mentoring/profile`); helpWith is 20–2000 characters. */
export type SavePeerMentorProfileInput = {
  categories: PeerTopicCategory[];
  subTopics: string[];
  strongCourses: string[];
  projects: string[];
  erasmus: string;
  helpWith: string;
  linkedinUrl: string;
  /** Only for chosen categories; the backend drops any other. */
  levels: PeerTopicLevels;
  /** At most ten; an empty list clears the saved ones. */
  experiences: PeerExperienceCard[];
  /** At most 200 characters; blank means online only, null keeps the saved place. */
  meetingPlace: string | null;
};

/** An experience card being filled in, as a draft keeps it: any field may still be empty. */
export type PeerExperienceCardDraft = {
  [Field in keyof PeerExperienceCard]: PeerExperienceCard[Field] | null;
};

/**
 * The peer-mentor wizard part-way through (`/api/peer-mentoring/profile/draft`): the publish answers with none of
 * their minimums, plus the step to reopen on. One per student; publishing removes it.
 */
export type PeerMentorProfileDraft = {
  step: string | null;
  categories: PeerTopicCategory[] | null;
  subTopics: string[] | null;
  strongCourses: string[] | null;
  projects: string[] | null;
  erasmus: string | null;
  helpWith: string | null;
  linkedinUrl: string | null;
  levels: PeerTopicLevels | null;
  experiences: PeerExperienceCardDraft[] | null;
  /** Null in a draft saved before drafts kept the place, so the published place stays; "" clears it. */
  meetingPlace: string | null;
};

export type SavedPeerMentorProfileDraft = {
  draft: PeerMentorProfileDraft;
  updatedAt: string;
};
