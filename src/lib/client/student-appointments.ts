import type { Appointment } from "@/interfaces/appointment";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { getStudentOfficeHoursAppointments } from "@/lib/client/student-office-hours";

/**
 * The peer-mentoring sessions booked on the student's requests, as mentee and as mentor, plus the Office Hours requests when Office Hours is open to the student
 * (while it is coming soon its routes refuse them, so they are not asked for).
 */
export async function getStudentAppointments(
  officeHoursOpen: boolean,
): Promise<Appointment[]> {
  const [peer, officeHours] = await Promise.all([
    backendHttp.get<Appointment[]>("/api/peer-mentoring/appointments"),
    officeHoursOpen ? getStudentOfficeHoursAppointments() : [],
  ]);
  return [...requireSuccess(peer), ...officeHours];
}
