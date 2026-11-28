import { beforeEach, describe, expect, it, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import {
  getProgramOfficeHoursAppointment,
  getProgramOfficeHoursAppointments,
  programOfficeHoursSearch,
} from "@/lib/client/program-office-hours";
import {
  appointmentDetail,
  programAppointments,
} from "@test/fixtures/program-office-hours";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const query = {
  status: null,
  faculty: "Fen-Edebiyat Fakültesi",
  search: null,
  from: "2026-11-09",
  to: "2026-11-15",
  page: 0,
  size: 25,
};

describe("program office hours browser client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("writes only the filters that are set into the query string", () => {
    expect(programOfficeHoursSearch(query)).toBe(
      "faculty=Fen-Edebiyat+Fak%C3%BCltesi&from=2026-11-09&to=2026-11-15&page=0&size=25",
    );
  });

  it("loads a program's appointments and surfaces a failure", async () => {
    vi.mocked(backendHttp.get).mockResolvedValueOnce({
      status: 200,
      data: programAppointments(),
    });
    await expect(
      getProgramOfficeHoursAppointments("p 1", query),
    ).resolves.toEqual(programAppointments());
    expect(backendHttp.get).toHaveBeenCalledWith(
      `/api/coordinator/programs/p%201/office-hours/appointments?${programOfficeHoursSearch(query)}`,
    );

    vi.mocked(backendHttp.get).mockResolvedValueOnce({
      status: 502,
      data: { message: "Randevular yüklenemedi." },
    });
    await expect(getProgramOfficeHoursAppointments("p", query)).rejects.toThrow(
      "Randevular yüklenemedi.",
    );
  });

  it("loads one appointment for the drawer", async () => {
    vi.mocked(backendHttp.get).mockResolvedValueOnce({
      status: 200,
      data: appointmentDetail(),
    });

    await expect(
      getProgramOfficeHoursAppointment("p 1", "r 1"),
    ).resolves.toEqual(appointmentDetail());
    expect(backendHttp.get).toHaveBeenCalledWith(
      "/api/coordinator/programs/p%201/office-hours/appointments/r%201",
    );
  });
});
