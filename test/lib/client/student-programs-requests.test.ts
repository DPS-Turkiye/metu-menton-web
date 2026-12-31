import { beforeEach, describe, expect, it, vi } from "vitest";

import { StudentProgramKind } from "@/interfaces/program";
import { backendHttp } from "@/lib/client/backend-http";
import {
  answerProgramQuestion,
  correctStudentKind,
  getProgramQuestionOpen,
  getRunningStudentKinds,
} from "@/lib/client/student-programs";
import { createMentorResponse } from "@test/fixtures/mentors";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

describe("student program calls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the running kinds and whether the question is open", async () => {
    vi.mocked(backendHttp.get)
      .mockResolvedValueOnce(
        createMentorResponse({ running: [StudentProgramKind.Iskur] }),
      )
      .mockResolvedValueOnce(createMentorResponse({ open: true }));

    await expect(getRunningStudentKinds()).resolves.toEqual([
      StudentProgramKind.Iskur,
    ]);
    await expect(getProgramQuestionOpen()).resolves.toBe(true);
    expect(backendHttp.get).toHaveBeenNthCalledWith(
      1,
      "/api/programs/student-kinds",
    );
    expect(backendHttp.get).toHaveBeenNthCalledWith(
      2,
      "/api/student/program-question",
    );
  });

  it("sends the answer and a correction", async () => {
    vi.mocked(backendHttp.put).mockResolvedValue(
      createMentorResponse({ open: false }),
    );
    vi.mocked(backendHttp.post).mockResolvedValue(createMentorResponse({}));

    await answerProgramQuestion(false);
    await correctStudentKind("p 1", "u/1");

    expect(backendHttp.put).toHaveBeenCalledWith(
      "/api/student/program-question",
      { iskurStudent: false },
    );
    expect(backendHttp.post).toHaveBeenCalledWith(
      "/api/coordinator/programs/p%201/students/u%2F1/kind-correction",
      {},
    );
  });
});
