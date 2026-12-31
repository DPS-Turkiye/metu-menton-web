import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramQuestionCard } from "@/components/student/program-question-card";
import { PROGRAM_QUESTION_QUERY_KEY } from "@/hooks/use-program-question";
import {
  answerProgramQuestion,
  getProgramQuestionOpen,
} from "@/lib/client/student-programs";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/student-programs", () => ({
  answerProgramQuestion: vi.fn(),
  getProgramQuestionOpen: vi.fn(),
}));

const title = { name: "Hangi programdasın?" };

describe("ProgramQuestionCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows nothing to a student who has a program", async () => {
    vi.mocked(getProgramQuestionOpen).mockResolvedValue(false);
    const { queryClient } = renderWithQueryClient(<ProgramQuestionCard />);

    await waitFor(() =>
      expect(queryClient.getQueryData(PROGRAM_QUESTION_QUERY_KEY)).toBe(false),
    );
    expect(screen.queryByRole("region", title)).toBeNull();
  });

  it("saves the answer and goes away", async () => {
    vi.mocked(getProgramQuestionOpen)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);
    vi.mocked(answerProgramQuestion).mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramQuestionCard />);

    await screen.findByRole("region", title);
    const save = screen.getByRole("button", { name: "Kaydet" });
    expect(save).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: /^Hayır/ }));
    await user.click(save);

    expect(vi.mocked(answerProgramQuestion).mock.calls[0]?.[0]).toBe(false);
    await waitFor(() => expect(screen.queryByRole("region", title)).toBeNull());
  });

  it("goes away when it was already answered in another tab", async () => {
    vi.mocked(getProgramQuestionOpen)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);
    vi.mocked(answerProgramQuestion).mockRejectedValue(new Error("Cevaplandı"));
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramQuestionCard />);

    await user.click(await screen.findByRole("radio", { name: /^Hayır/ }));
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() => expect(screen.queryByRole("region", title)).toBeNull());
  });

  it("keeps the question and says why when the answer is refused", async () => {
    vi.mocked(getProgramQuestionOpen).mockResolvedValue(true);
    vi.mocked(answerProgramQuestion).mockRejectedValue(
      new Error("Bu program için kayıtlar henüz açılmadı."),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramQuestionCard />);

    await user.click(await screen.findByRole("radio", { name: /^Evet/ }));
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    expect(
      await screen.findByText("Bu program için kayıtlar henüz açılmadı."),
    ).toBeVisible();
    expect(screen.getByRole("region", title)).toBeVisible();
  });
});
