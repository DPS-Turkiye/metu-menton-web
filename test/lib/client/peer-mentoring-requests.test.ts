import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  PeerSessionCancelCategory,
  PeerTopicCategory,
} from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { UserRole } from "@/interfaces/session";
import { backendHttp } from "@/lib/client/backend-http";
import {
  cancelPeerMentoring,
  cancelPeerSession,
  createPeerMentoringRequest,
  deletePeerMentorDraft,
  getPeerCategories,
  getPeerMatches,
  getPeerMentee,
  getPeerMentor,
  getPeerMentorCounts,
  getPeerMentorDraft,
  getPeerMentoringRequests,
  getPeerMentorProfile,
  getPeerMentors,
  getPeerMentorSlots,
  getPeerProposalSlots,
  getReceivedPeerRequests,
  savePeerMentorDraft,
  savePeerMentorIntake,
  savePeerMentorProfile,
  suggestPeerSessionTime,
} from "@/lib/client/peer-mentoring";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";
import { createMentorResponse } from "@test/fixtures/mentors";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const request = {
  mentorId: "peer-1",
  category: PeerTopicCategory.CareerInternship,
  message: "Staj başvurusu için yardım",
  slotId: "slot-1",
  format: PeerMeetingFormat.InPerson,
};
const profile = {
  categories: [PeerTopicCategory.TechnicalDigital],
  subTopics: ["React"],
  strongCourses: ["CENG 242"],
  projects: [],
  erasmus: "",
  helpWith: "Frontend",
  linkedinUrl: "",
  levels: {},
  experiences: [],
  meetingPlace: "Kütüphane, 2. kat",
};

const draftBody = {
  step: "topics",
  categories: [PeerTopicCategory.CareerInternship],
  subTopics: null,
  strongCourses: null,
  projects: null,
  erasmus: null,
  helpWith: null,
  linkedinUrl: null,
  levels: null,
  experiences: null,
  meetingPlace: null,
};

const calls: ClientCall[] = [
  {
    title: "getPeerMentors sends the chosen category and search text",
    call: () =>
      getPeerMentors({
        category: PeerTopicCategory.AcademicDevelopment,
        query: "lineer",
      }),
    method: "get",
    args: [
      "/api/peer-mentoring/mentors",
      {
        params: {
          category: PeerTopicCategory.AcademicDevelopment,
          q: "lineer",
        },
      },
    ],
  },
  {
    title:
      "getPeerMentors leaves out an empty filter instead of sending blanks",
    call: () => getPeerMentors({ category: null, query: "" }),
    method: "get",
    args: [
      "/api/peer-mentoring/mentors",
      { params: { category: undefined, q: undefined } },
    ],
  },
  {
    title:
      "getPeerMentors sends a sub-topic and asks for this week only when set",
    call: () =>
      getPeerMentors({
        category: null,
        query: "",
        subTopic: "fixture-cv",
        availableThisWeek: true,
      }),
    method: "get",
    args: [
      "/api/peer-mentoring/mentors",
      {
        params: {
          category: undefined,
          q: undefined,
          subTopic: "fixture-cv",
          availableThisWeek: true,
        },
      },
    ],
  },
  {
    title:
      "getPeerMentors trims the text and leaves out a sub-topic no catalogue id can be",
    call: () =>
      getPeerMentors({
        category: null,
        query: "  lineer ",
        subTopic: "x".repeat(65),
      }),
    method: "get",
    args: [
      "/api/peer-mentoring/mentors",
      { params: { category: undefined, q: "lineer", subTopic: undefined } },
    ],
  },
  {
    title: "getPeerMatches sends the topic, sub-topics and hurry only",
    call: () =>
      getPeerMatches({
        topic: PeerTopicCategory.CareerInternship,
        subTopics: ["fixture-cv", "excel"],
        thisWeek: true,
      }),
    method: "get",
    args: [
      "/api/peer-mentoring/match",
      {
        params: {
          category: PeerTopicCategory.CareerInternship,
          subTopics: "fixture-cv,excel",
          thisWeek: true,
        },
      },
    ],
  },
  {
    title: "getPeerMentor reads one mentor by id",
    call: () => getPeerMentor("8c5f0f0e-6a3e-4c55-9d2d-2a7c7b1f0a11"),
    method: "get",
    args: ["/api/peer-mentoring/mentors/8c5f0f0e-6a3e-4c55-9d2d-2a7c7b1f0a11"],
  },
  {
    title: "getPeerMentorSlots reads one mentor's free times",
    call: () => getPeerMentorSlots("peer 1"),
    method: "get",
    args: ["/api/peer-mentoring/mentors/peer%201/slots"],
  },
  {
    title: "getPeerMentorCounts reads the mentors per category",
    call: () => getPeerMentorCounts(),
    method: "get",
    args: ["/api/peer-mentoring/mentor-counts"],
  },
  {
    title: "savePeerMentorDraft puts the draft under its own key",
    call: () => savePeerMentorDraft(draftBody),
    method: "put",
    args: ["/api/peer-mentoring/profile/draft", { draft: draftBody }],
  },
  {
    title: "deletePeerMentorDraft deletes the draft",
    call: () => deletePeerMentorDraft(),
    method: "delete",
    args: ["/api/peer-mentoring/profile/draft"],
    returnsNothing: true,
  },
  {
    title: "getPeerCategories reads a student's categories with no side param",
    call: () => getPeerCategories(),
    method: "get",
    args: ["/api/peer-mentoring/categories", undefined],
  },
  {
    title: "getPeerCategories reads a peer mentor's categories as a mentor",
    call: () => getPeerCategories(UserRole.Mentor),
    method: "get",
    args: [
      "/api/peer-mentoring/categories",
      { params: { as: UserRole.Mentor } },
    ],
  },
  {
    title: "getPeerMentoringRequests lists the student's own requests",
    call: () => getPeerMentoringRequests(),
    method: "get",
    args: ["/api/peer-mentoring/requests"],
  },
  {
    title: "createPeerMentoringRequest posts the request",
    call: () => createPeerMentoringRequest(request),
    method: "post",
    args: ["/api/peer-mentoring/requests", request],
  },
  {
    title: "cancelPeerMentoring posts the reason to the request's cancellation",
    call: () => cancelPeerMentoring("request 1", "Dönem bitti"),
    method: "post",
    args: [
      "/api/peer-mentoring/requests/request%201/cancellation",
      { reason: "Dönem bitti" },
    ],
  },
  {
    title:
      "cancelPeerSession posts the reason category and the note to the session's cancellation",
    call: () =>
      cancelPeerSession("meeting-1", {
        category: PeerSessionCancelCategory.ExamOrClass,
        note: null,
      }),
    method: "post",
    args: [
      "/api/peer-mentoring/appointments/meeting-1/cancellation",
      { category: PeerSessionCancelCategory.ExamOrClass, note: null },
    ],
    returnsNothing: true,
  },
  {
    title:
      "getPeerProposalSlots lists the times the match's students may suggest",
    call: () => getPeerProposalSlots("request/1"),
    method: "get",
    args: ["/api/peer-mentoring/requests/request%2F1/proposals/slots"],
  },
  {
    title:
      "suggestPeerSessionTime posts the picked slot to the match's proposals",
    call: () => suggestPeerSessionTime("request-1", "slot-1"),
    method: "post",
    args: [
      "/api/peer-mentoring/requests/request-1/proposals",
      { slotId: "slot-1" },
    ],
    returnsNothing: true,
  },
  {
    title: "getReceivedPeerRequests lists requests sent to the peer mentor",
    call: () => getReceivedPeerRequests(),
    method: "get",
    args: ["/api/peer-mentoring/requests", { params: { as: UserRole.Mentor } }],
  },
  {
    title: "getPeerMentorProfile reads the peer mentor's own profile",
    call: () => getPeerMentorProfile(),
    method: "get",
    args: ["/api/peer-mentoring/profile"],
  },
  {
    title: "savePeerMentorIntake puts the capacity and the new-requests switch",
    call: () =>
      savePeerMentorIntake({ menteeCapacity: 3, acceptingRequests: true }),
    method: "put",
    args: [
      "/api/peer-mentoring/profile/intake",
      { menteeCapacity: 3, acceptingRequests: true },
    ],
  },
  {
    title: "savePeerMentorProfile puts the whole profile",
    call: () => savePeerMentorProfile(profile),
    method: "put",
    args: ["/api/peer-mentoring/profile", profile],
  },
];

describe("peer mentoring client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  itSendsEachClientCall(calls, backendHttp);

  it("getPeerMentor answers null for a mentor the directory doesn't list or a malformed id", async () => {
    vi.mocked(backendHttp.get).mockResolvedValueOnce(
      createMentorResponse({ message: "Bulunamadı." }, 404),
    );
    await expect(getPeerMentor("someone")).resolves.toBeNull();

    vi.mocked(backendHttp.get).mockResolvedValueOnce(
      createMentorResponse({ message: "Geçersiz." }, 400),
    );
    await expect(getPeerMentor("not-a-uuid")).resolves.toBeNull();
  });

  it("getPeerMentee answers null for someone who is not a mentee, and fails on a server error", async () => {
    vi.mocked(backendHttp.get).mockResolvedValueOnce(
      createMentorResponse({ message: "yok" }, 404),
    );
    await expect(getPeerMentee("someone")).resolves.toBeNull();
    vi.mocked(backendHttp.get).mockResolvedValueOnce(
      createMentorResponse({ message: "hata" }, 500),
    );
    await expect(getPeerMentee("someone")).rejects.toThrow("hata");
  });

  it("getPeerMentor still fails on a server error", async () => {
    vi.mocked(backendHttp.get).mockResolvedValueOnce(
      createMentorResponse({ message: "Hata" }, 500),
    );
    await expect(getPeerMentor("someone")).rejects.toThrow();
  });

  it("getPeerMentorDraft answers null when there is no draft", async () => {
    vi.mocked(backendHttp.get).mockResolvedValueOnce(
      createMentorResponse({ message: "Taslak yok." }, 404),
    );
    await expect(getPeerMentorDraft()).resolves.toBeNull();
  });

  it("getPeerMentorProfile answers null before the wizard has published a profile", async () => {
    vi.mocked(backendHttp.get).mockResolvedValue(
      createMentorResponse({ message: "Profil bulunamadı." }, 404),
    );

    await expect(getPeerMentorProfile()).resolves.toBeNull();
  });
});
