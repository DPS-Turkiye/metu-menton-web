import { BadgeCode, BadgeKind } from "@/interfaces/badges";
import { Weekday, type MentorAvailabilitySlot } from "@/interfaces/mentor";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  PeerExperienceKind,
  PeerTopicCategory,
  PeerTopicLevel,
  type CreatePeerMentoringRequestInput,
  type PeerCategoryCount,
  type PeerMentorCard,
  type PeerMentorDetail,
  type PeerMentorFilter,
  type PeerMentoringPerson,
  type PeerMentoringRequest,
  type PeerMentorProfile,
} from "@/interfaces/peer-mentoring";

// Test stand-in for the peer-mentoring API: the same filtering and request rules the backend applies.
const STUDENT: PeerMentoringPerson = {
  userId: "fixture-student-1",
  fullName: "Ayşe Yılmaz",
  department: "Bilgisayar Mühendisliği",
};

export const PEER_MENTOR_SUBTOPICS: Record<string, string[]> = {
  "fixture-peer-1": ["fixture-cv", "fixture-code"],
  "fixture-peer-2": ["fixture-exchange"],
  "fixture-peer-3": ["fixture-project"],
  "fixture-peer-4": ["fixture-clubs", "fixture-time"],
};

export const PEER_MENTORS_FIXTURE: PeerMentorCard[] = [
  {
    mentorId: "fixture-peer-1",
    fullName: "Deniz Kaya",
    department: "Bilgisayar Mühendisliği",
    classYear: 4,
    categories: [
      PeerTopicCategory.CareerInternship,
      PeerTopicCategory.TechnicalDigital,
    ],
    subTopics: PEER_MENTOR_SUBTOPICS["fixture-peer-1"] ?? [],
    helpWith:
      "Yazılım stajı başvuruları, CV ve teknik mülakatlara hazırlık konusunda yardımcı olabilirim.",
    recommendationReasons: ["Bu derste güçlü: CENG 242", "Aynı bölüm"],
    capacityFull: false,
    acceptingRequests: true,
    availableThisWeek: true,
    badges: [
      {
        code: BadgeCode.Sessions10,
        kind: BadgeKind.Achievement,
        programId: "fixture-program",
        awardedAt: "2026-10-01T10:00:00+03:00",
      },
    ],
    meetingPlace: null,
  },
  {
    mentorId: "fixture-peer-2",
    fullName: "Elif Şahin",
    department: "Endüstri Mühendisliği",
    classYear: 3,
    categories: [
      PeerTopicCategory.International,
      PeerTopicCategory.AcademicDevelopment,
    ],
    subTopics: PEER_MENTOR_SUBTOPICS["fixture-peer-2"] ?? [],
    helpWith:
      "Erasmus başvurusu, ders denkliği ve yurt dışında bir dönem geçirmek üzerine konuşabiliriz.",
    recommendationReasons: ["Yurt dışı deneyimi var"],
    capacityFull: false,
    acceptingRequests: true,
    availableThisWeek: false,
    badges: [],
    meetingPlace: null,
  },
  {
    mentorId: "fixture-peer-3",
    fullName: "Mert Aydın",
    department: "Elektrik-Elektronik Mühendisliği",
    classYear: 4,
    categories: [
      PeerTopicCategory.Entrepreneurship,
      PeerTopicCategory.ResearchAcademicCareer,
    ],
    subTopics: PEER_MENTOR_SUBTOPICS["fixture-peer-3"] ?? [],
    helpWith:
      "Bir proje fikrini prototipe çevirmek ve lisans araştırma projelerine katılmak konusunda deneyimimi paylaşırım.",
    recommendationReasons: ["Benzer bir projede çalıştı"],
    capacityFull: true,
    acceptingRequests: true,
    availableThisWeek: false,
    badges: [],
    meetingPlace: null,
  },
  {
    mentorId: "fixture-peer-4",
    fullName: "Zeynep Arslan",
    department: "Psikoloji",
    classYear: 3,
    categories: [
      PeerTopicCategory.CampusLife,
      PeerTopicCategory.PersonalProfessional,
    ],
    subTopics: PEER_MENTOR_SUBTOPICS["fixture-peer-4"] ?? [],
    helpWith:
      "Kampüse uyum, zaman yönetimi ve kulüplerde sorumluluk almak konusunda yanındayım.",
    recommendationReasons: [],
    capacityFull: false,
    acceptingRequests: true,
    availableThisWeek: true,
    badges: [],
    meetingPlace: null,
  },
];

const INITIAL_REQUESTS: PeerMentoringRequest[] = [
  {
    id: "fixture-peer-request-1",
    mentor: {
      userId: "fixture-peer-2",
      fullName: "Elif Şahin",
      department: "Endüstri Mühendisliği",
    },
    mentee: STUDENT,
    category: PeerTopicCategory.International,
    message:
      "Bahar döneminde Erasmus'a başvurmak istiyorum, nereden başlamalıyım?",
    status: MentorshipRequestStatus.Pending,
    createdAt: "2026-11-06T10:15:00+03:00",
    acceptedAt: null,
    proposedStartsAt: null,
    format: null,
    cancellation: null,
  },
];

let requests: PeerMentoringRequest[] = structuredClone(INITIAL_REQUESTS);
let nextRequest = 1;

/** The catalogue sub-topics each fixture mentor offers (ids from the profile-completion catalogue). */
export function peerMentorsFixture({
  category,
  query,
  subTopic,
  availableThisWeek,
}: PeerMentorFilter) {
  const needle = query.trim().toLocaleLowerCase("tr");
  return PEER_MENTORS_FIXTURE.filter(
    (mentor) =>
      (!category || mentor.categories.includes(category)) &&
      (!subTopic ||
        (PEER_MENTOR_SUBTOPICS[mentor.mentorId] ?? []).includes(subTopic)) &&
      (!availableThisWeek || mentor.availableThisWeek) &&
      (!needle ||
        [mentor.fullName, mentor.department ?? "", mentor.helpWith].some(
          (text) => text.toLocaleLowerCase("tr").includes(needle),
        )),
  );
}

/** One fixture mentor's profile page, or null for an id the directory doesn't list. */
export function peerMentorDetailFixture(
  mentorId: string,
): PeerMentorDetail | null {
  const card = PEER_MENTORS_FIXTURE.find((item) => item.mentorId === mentorId);
  if (!card) return null;
  const isDeniz = mentorId === "fixture-peer-1";
  return {
    ...card,
    subTopics: [...(PEER_MENTOR_SUBTOPICS[mentorId] ?? []), "Serbest konu"],
    strongCourses: isDeniz ? ["CENG 242", "CENG 315"] : [],
    projects: isDeniz ? ["Kampüs etkinlik uygulaması"] : [],
    erasmus: isDeniz ? "TU Delft, 2025 bahar" : null,
    linkedinUrl: isDeniz ? "https://www.linkedin.com/in/deniz-kaya" : null,
    weeklyHours: isDeniz
      ? [
          {
            id: "fixture-rule-sat",
            dayOfWeek: Weekday.Saturday,
            startTime: "12:00:00",
            endTime: "15:00:00",
            slotMinutes: 60,
          },
          {
            id: "fixture-rule-tue",
            dayOfWeek: Weekday.Tuesday,
            startTime: "18:00:00",
            endTime: "20:00:00",
            slotMinutes: 60,
          },
        ]
      : [],
    levels: isDeniz
      ? { [PeerTopicCategory.CareerInternship]: PeerTopicLevel.Advanced }
      : {},
    experiences: isDeniz
      ? [
          {
            kind: PeerExperienceKind.Internship,
            title: "Yaz stajyeri",
            organization: "ABC Lojistik",
            startedOn: "2025-07",
            endedOn: "2025-08",
            summary: "Haftalık operasyon raporları hazırladım.",
          },
          {
            kind: PeerExperienceKind.Club,
            title: "Etkinlik koordinatörü",
            organization: "ODTÜ Kariyer Kulübü",
            startedOn: "2024-09",
            endedOn: null,
            summary: null,
          },
        ]
      : [],
  };
}

/** Mentors per category, counted the way the backend does over the fixture directory. */
export function peerMentorCountsFixture(
  active: readonly PeerTopicCategory[],
): PeerCategoryCount[] {
  return active.map((category) => ({
    category,
    mentorCount: PEER_MENTORS_FIXTURE.filter((mentor) =>
      mentor.categories.includes(category),
    ).length,
  }));
}

export function peerMentoringRequestsFixture() {
  return requests;
}

/**
 * A mentor's free times: Wed 18 Nov 2099 at 17:00 and 17:30 and Fri 20 Nov 2099 at 16:00 (Turkey time), 30 min each.
 * A request sent for one of them carries its start.
 */
export const PEER_MENTOR_SLOTS_FIXTURE: readonly MentorAvailabilitySlot[] = [
  {
    id: "fixture-slot-1",
    startsAt: "2099-11-18T14:00:00Z",
    durationMinutes: 30,
    booked: false,
  },
  {
    id: "fixture-slot-2",
    startsAt: "2099-11-18T14:30:00Z",
    durationMinutes: 30,
    booked: false,
  },
  {
    id: "fixture-slot-3",
    startsAt: "2099-11-20T13:00:00Z",
    durationMinutes: 30,
    booked: false,
  },
];

export function peerMentorSlotsFixture(): MentorAvailabilitySlot[] {
  return structuredClone([...PEER_MENTOR_SLOTS_FIXTURE]);
}

export function addPeerMentoringRequestFixture(
  input: CreatePeerMentoringRequestInput,
): PeerMentoringRequest {
  const mentor = PEER_MENTORS_FIXTURE.find(
    (item) => item.mentorId === input.mentorId,
  );
  if (!mentor) throw new Error(`Unknown fixture mentor ${input.mentorId}`);
  const request: PeerMentoringRequest = {
    id: `fixture-peer-request-new-${nextRequest++}`,
    mentor: {
      userId: mentor.mentorId,
      fullName: mentor.fullName,
      department: mentor.department,
    },
    mentee: STUDENT,
    category: input.category,
    message: input.message,
    status: MentorshipRequestStatus.Pending,
    createdAt: new Date().toISOString(),
    acceptedAt: null,
    proposedStartsAt:
      PEER_MENTOR_SLOTS_FIXTURE.find((slot) => slot.id === input.slotId)
        ?.startsAt ?? null,
    format: input.format,
    cancellation: null,
  };
  requests = [request, ...requests];
  return request;
}

export function resetPeerMentoringFixtures() {
  requests = structuredClone(INITIAL_REQUESTS);
  nextRequest = 1;
}

/** A request Mert Demir received as a peer mentor, from `name`. */
export function receivedPeerRequest(
  id: string,
  name: string,
  status: MentorshipRequestStatus = MentorshipRequestStatus.Pending,
): PeerMentoringRequest {
  return {
    id,
    mentor: { userId: "me", fullName: "Mert Demir", department: null },
    mentee: { userId: `student-${id}`, fullName: name, department: null },
    category: PeerTopicCategory.CareerInternship,
    message: "Staj başvurusu için CV'me bakar mısın?",
    status,
    createdAt: "2026-11-18T09:30:00Z",
    acceptedAt: null,
    proposedStartsAt: null,
    format: null,
    cancellation: null,
  };
}

/** A published peer mentor's profile: enough for the screens that only ask whether one exists. */
export function peerMentorProfileFixture(): PeerMentorProfile {
  return {
    categories: [PeerTopicCategory.CareerInternship],
    subTopics: [],
    strongCourses: [],
    projects: [],
    erasmus: null,
    helpWith: "Staj ve CV konusunda yardımcı olurum.",
    linkedinUrl: null,
    department: "Endüstri Mühendisliği",
    classYear: 4,
    menteeCapacity: 4,
    acceptingRequests: true,
    levels: {},
    experiences: [],
    meetingPlace: null,
  };
}
