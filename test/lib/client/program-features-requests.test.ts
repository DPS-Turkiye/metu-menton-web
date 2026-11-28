import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramFeature } from "@/interfaces/program";
import { backendHttp } from "@/lib/client/backend-http";
import { getMyProgramFeatures } from "@/lib/client/program-features";
import { SIGNED_IN_USER_ID } from "@test/mocks/backend-http";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

beforeEach(() => vi.clearAllMocks());

describe("getMyProgramFeatures", () => {
  it("reads the features from the signed-in person's own account", async () => {
    vi.mocked(backendHttp.get).mockResolvedValue({
      status: 200,
      data: {
        programFeatures: [ProgramFeature.OfficeHours, "SOMETHING_NEW"],
      },
    });
    await expect(getMyProgramFeatures()).resolves.toEqual([
      ProgramFeature.OfficeHours,
    ]);
    expect(backendHttp.get).toHaveBeenCalledWith(
      `/api/users/${encodeURIComponent(SIGNED_IN_USER_ID)}`,
    );
  });

  it("answers null when the account does not say", async () => {
    vi.mocked(backendHttp.get).mockResolvedValue({ status: 200, data: {} });
    await expect(getMyProgramFeatures()).resolves.toBeNull();
  });

  it("throws the backend's refusal", async () => {
    vi.mocked(backendHttp.get).mockResolvedValue({
      status: 401,
      data: { message: "Oturum gerekli." },
    });
    await expect(getMyProgramFeatures()).rejects.toThrow();
  });
});
