import { screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { SessionRecordingScreen } from "@/components/student/session-recording-screen";
import { getSessionRecording } from "@/lib/client/student-appointments";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/student-appointments", () => ({
  getSessionRecording: vi.fn(),
}));

const EMPTY = {
  meetingId: "meeting-1",
  transcript: null,
  transcriptPublishedAt: null,
  report: null,
  reportPublishedAt: null,
};

beforeEach(() => {
  vi.mocked(getSessionRecording).mockReset();
});

it("shows the session's AI report and transcript", async () => {
  vi.mocked(getSessionRecording).mockResolvedValue({
    ...EMPTY,
    transcript: [
      { id: "1", speaker: "Zeynep", text: "CV'mi getirdim.", at: "00:01" },
      {
        id: "2",
        speaker: "Mert",
        text: "Önce deneyimlere bakalım.",
        at: "00:05",
      },
    ],
    report: {
      title: "Görüşme",
      meetingDate: null,
      topic: null,
      summary: "CV ve staj başvuruları konuşuldu.",
      topicsDiscussed: ["CV", "CV"],
      decisions: [],
      actionItems: [{ task: "CV'yi güncelle", owner: "Zeynep", due: null }],
      risksOrBlockers: [],
      nextSteps: ["İki staj ilanına başvur"],
      model: "test",
    },
  });
  renderWithQueryClient(<SessionRecordingScreen meetingId="meeting-1" />);

  expect(
    await screen.findByText("CV ve staj başvuruları konuşuldu."),
  ).toBeInTheDocument();
  expect(getSessionRecording).toHaveBeenCalledWith("meeting-1");
  expect(screen.getAllByText("CV")).toHaveLength(1);
  expect(screen.getByText("CV'yi güncelle · Zeynep")).toBeInTheDocument();
  expect(screen.getByText("İki staj ilanına başvur")).toBeInTheDocument();
  expect(screen.queryByText("Kararlar")).not.toBeInTheDocument();
  expect(screen.getByText("Önce deneyimlere bakalım.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Randevularım" })).toHaveAttribute(
    "href",
    "/student/appointments",
  );
});

it("says when there is no report or transcript", async () => {
  vi.mocked(getSessionRecording).mockResolvedValue(EMPTY);
  renderWithQueryClient(<SessionRecordingScreen meetingId="meeting-1" />);

  expect(
    await screen.findByText("Bu görüşme için rapor yok."),
  ).toBeInTheDocument();
  expect(screen.getByText("Bu görüşme için döküm yok.")).toBeInTheDocument();
});

it("says when the recording can't be opened", async () => {
  vi.mocked(getSessionRecording).mockRejectedValue(new Error("404"));
  renderWithQueryClient(<SessionRecordingScreen meetingId="meeting-1" />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Kayıt açılamadı.",
  );
});
