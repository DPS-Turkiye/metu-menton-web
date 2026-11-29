import { beforeEach, expect, it, vi } from "vitest";

import { AppointmentKind } from "@/interfaces/appointment";
import { backendHttp } from "@/lib/client/backend-http";
import { getStudentAppointments } from "@/lib/client/student-appointments";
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
