import { beforeEach, expect, it, vi } from "vitest";

import { AppointmentKind } from "@/interfaces/appointment";
import { backendHttp } from "@/lib/client/backend-http";
import {
  deleteSessionRecording,
  getSessionRecording,
  getStudentAppointments,
  setSessionRecordingConsent,
  stopSessionRecording,
} from "@/lib/client/student-appointments";
import { getStudentHome } from "@/lib/client/student-home";
import { getStudentOfficeHoursAppointments } from "@/lib/client/student-office-hours";
import { getStudentProfileCompletion } from "@/lib/client/student-profile-completion";
import {
  peerAppointment,
  STUDENT_APPOINTMENTS,
} from "@test/fixtures/student-appointments";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/client/student-office-hours", () => ({
  getStudentOfficeHoursAppointments: vi.fn(),
}));
vi.mock("@/lib/client/student-profile-completion", () => ({
  getStudentProfileCompletion: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getStudentOfficeHoursAppointments).mockResolvedValue([]);
  vi.mocked(backendHttp.get).mockResolvedValue({
    status: 200,
    data: STUDENT_APPOINTMENTS,
  });
  vi.mocked(getStudentProfileCompletion).mockResolvedValue({
    topics: [],
    subtopics: [],
    goal: "",
    completed: false,
    skipped: false,
  });
});

it("reads the student's peer-mentoring sessions from the backend", async () => {
  expect(await getStudentAppointments(true)).toEqual(STUDENT_APPOINTMENTS);
  expect(backendHttp.get).toHaveBeenCalledWith(
    "/api/peer-mentoring/appointments",
  );
});

it("adds the Office Hours requests after the peer sessions", async () => {
  const officeHours = peerAppointment({
    id: "office-hours-1",
    kind: AppointmentKind.OfficeHours,
  });
  vi.mocked(getStudentOfficeHoursAppointments).mockResolvedValue([officeHours]);
  expect(await getStudentAppointments(true)).toEqual([
    ...STUDENT_APPOINTMENTS,
    officeHours,
  ]);
});

it("leaves the Office Hours requests out while Office Hours is coming soon", async () => {
  expect(await getStudentAppointments(false)).toEqual(STUDENT_APPOINTMENTS);
  expect(getStudentOfficeHoursAppointments).not.toHaveBeenCalled();
});

it("gives Ana Sayfa every appointment and the profile state", async () => {
  const home = await getStudentHome(true);

  expect(home).toEqual({
    profileCompleted: false,
    appointments: STUDENT_APPOINTMENTS,
  });
});

it("stops asking for the profile once it is finished or skipped", async () => {
  vi.mocked(getStudentProfileCompletion).mockResolvedValue({
    topics: [],
    subtopics: [],
    goal: "",
    completed: false,
    skipped: true,
  });
  expect((await getStudentHome(true)).profileCompleted).toBe(true);
});

it("asks Ana Sayfa's appointments without Office Hours while it is coming soon", async () => {
  await getStudentHome(false);
  expect(getStudentOfficeHoursAppointments).not.toHaveBeenCalled();
});

it("sends the caller's recording consent for one session", async () => {
  const recording = {
    changeable: true,
    withinHours: true,
    sharedRoom: false,
    mine: true,
    theirs: false,
    transcriptReady: false,
    reportReady: false,
    missed: false,
    expired: false,
    stoppable: false,
    stopped: false,
    deletable: false,
    deleted: false,
  };
  vi.mocked(backendHttp.put).mockResolvedValue({
    status: 200,
    data: recording,
  });

  expect(await setSessionRecordingConsent("meeting-1", true)).toEqual(
    recording,
  );
  expect(backendHttp.put).toHaveBeenCalledWith(
    "/api/peer-mentoring/appointments/meeting-1/recording-consent",
    { consent: true },
  );
});

it("stops the recording bot and deletes the recording of one session", async () => {
  vi.mocked(backendHttp.post).mockResolvedValue({ status: 200, data: {} });
  vi.mocked(backendHttp.delete).mockResolvedValue({ status: 200, data: {} });

  await stopSessionRecording("meeting 1");
  await deleteSessionRecording("meeting 1");

  expect(backendHttp.post).toHaveBeenCalledWith(
    "/api/peer-mentoring/appointments/meeting%201/recording/stop",
  );
  expect(backendHttp.delete).toHaveBeenCalledWith(
    "/api/peer-mentoring/appointments/meeting%201/recording",
  );
});

it("reads a recorded session's transcript and report", async () => {
  const stored = {
    meetingId: "meeting-1",
    transcript: [{ id: "1", speaker: "Zeynep", text: "Merhaba", at: "00:01" }],
    transcriptPublishedAt: "2026-11-12T09:00:00Z",
    report: null,
    reportPublishedAt: null,
  };
  vi.mocked(backendHttp.get).mockResolvedValue({ status: 200, data: stored });

  expect(await getSessionRecording("meeting-1")).toEqual(stored);
  expect(backendHttp.get).toHaveBeenCalledWith(
    "/api/peer-mentoring/appointments/meeting-1/recording",
  );
});
