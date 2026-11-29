import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addStudentToProgram,
  getProgramMembership,
  removeStudentFromProgram,
} from "@/lib/client/admin-membership";
import { backendHttp } from "@/lib/client/backend-http";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const URL = "/api/admin/users/user%2F1/program";
const BEARER = { headers: { Authorization: "Bearer admin-token" } };

describe("admin program membership client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const ok = { status: 200, data: {} };
    vi.mocked(backendHttp.get).mockResolvedValue(ok);
    vi.mocked(backendHttp.put).mockResolvedValue(ok);
    vi.mocked(backendHttp.delete).mockResolvedValue(ok);
  });

  it("reads a student's semesters", async () => {
    await getProgramMembership("user/1");
    expect(backendHttp.get).toHaveBeenCalledWith(URL);
  });

  it("adds with the admin's own token and only the program id", async () => {
    await addStudentToProgram("user/1", "p1", "admin-token");
    expect(backendHttp.put).toHaveBeenCalledWith(
      URL,
      { programId: "p1" },
      BEARER,
    );
  });

  it("removes with the admin's own token", async () => {
    await removeStudentFromProgram("user/1", "admin-token");
    expect(backendHttp.delete).toHaveBeenCalledWith(URL, BEARER);
  });

  it("throws the backend's refusal", async () => {
    vi.mocked(backendHttp.delete).mockResolvedValue({
      status: 409,
      data: { message: "Açık işler var." },
    });
    await expect(
      removeStudentFromProgram("user/1", "admin-token"),
    ).rejects.toThrow();
  });
});
