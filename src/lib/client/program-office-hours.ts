import type {
  ProgramOfficeHoursAppointment,
  ProgramOfficeHoursAppointments,
  ProgramOfficeHoursQuery,
  ProgramOfficeHoursStudents,
  ProgramOfficeHoursStudentsQuery,
} from "@/interfaces/program-office-hours";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/** The query string for the filters that are set; text is trimmed, and an empty filter is left out rather than sent blank. */
export function programOfficeHoursSearch(
  query: ProgramOfficeHoursQuery | ProgramOfficeHoursStudentsQuery,
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null) continue;
    const text = String(value).trim();
    if (text !== "") search.set(key, text);
  }
  return search.toString();
}

export async function getProgramOfficeHoursAppointments(
  programId: string,
  query: ProgramOfficeHoursQuery,
) {
  return requireSuccess(
    await backendHttp.get<ProgramOfficeHoursAppointments>(
      `/api/coordinator/programs/${encodeURIComponent(programId)}/office-hours/appointments?${programOfficeHoursSearch(query)}`,
    ),
  );
}

export async function getProgramOfficeHoursAppointment(
  programId: string,
  requestId: string,
) {
  return requireSuccess(
    await backendHttp.get<ProgramOfficeHoursAppointment>(
      `/api/coordinator/programs/${encodeURIComponent(programId)}/office-hours/appointments/${encodeURIComponent(requestId)}`,
    ),
  );
}

export async function getProgramOfficeHoursStudents(
  programId: string,
  query: ProgramOfficeHoursStudentsQuery,
) {
  return requireSuccess(
    await backendHttp.get<ProgramOfficeHoursStudents>(
      `/api/coordinator/programs/${encodeURIComponent(programId)}/office-hours/students?${programOfficeHoursSearch(query)}`,
    ),
  );
}
