import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { SessionRecordingCard } from "@/components/student/ia/session-recording-card";
import type { AppointmentRecording } from "@/interfaces/appointment";
import { setSessionRecordingConsent } from "@/lib/client/student-appointments";
import { peerAppointment } from "@test/fixtures/student-appointments";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/student-appointments", () => ({
  setSessionRecordingConsent: vi.fn(),
}));

const OPEN: AppointmentRecording = {
  changeable: true,
  mine: false,
  theirs: false,
  transcriptReady: false,
  reportReady: false,
};

beforeEach(() => {
  vi.mocked(setSessionRecordingConsent)
    .mockReset()
    .mockResolvedValue({ ...OPEN, mine: true });
});

function show(recording: AppointmentRecording, onlineUrl?: string | null) {
  const appointment = peerAppointment(
    onlineUrl === undefined ? { recording } : { recording, onlineUrl },
  );
  renderWithQueryClient(
    <SessionRecordingCard appointment={appointment} recording={recording} />,
  );
}

it("shows the consent text and sends the viewer's consent when switched on", async () => {
  const user = userEvent.setup();
  show(OPEN);

  expect(screen.getByText(/bir kayıt botu katılır/)).toBeInTheDocument();
  expect(
    screen.getByText("Zeynep Demir henüz onay vermedi."),
  ).toBeInTheDocument();
  await user.click(
    screen.getByRole("switch", {
      name: "Bu görüşmenin kaydedilmesine onay veriyorum",
    }),
  );

  await waitFor(() =>
    expect(setSessionRecordingConsent).toHaveBeenCalledWith("meeting-1", true),
  );
});

it("takes the consent back when switched off, and says when both have agreed", async () => {
  const user = userEvent.setup();
  show({ ...OPEN, mine: true, theirs: true });

  expect(screen.getByText("Zeynep Demir onay verdi.")).toBeInTheDocument();
  expect(screen.getByText(/İkiniz de onay verdiniz/)).toBeInTheDocument();
  const toggle = screen.getByRole("switch");
  expect(toggle).toHaveAttribute("aria-checked", "true");
  await user.click(toggle);

  await waitFor(() =>
    expect(setSessionRecordingConsent).toHaveBeenCalledWith("meeting-1", false),
  );
});

it("shows the backend's answer when the consent is refused", async () => {
  const user = userEvent.setup();
  vi.mocked(setSessionRecordingConsent).mockRejectedValue(
    new Error("Şu anda tüm kayıt yerleri dolu."),
  );
  show(OPEN);

  await user.click(screen.getByRole("switch"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Şu anda tüm kayıt yerleri dolu.",
  );
});

it("says the bot needs the session's Meet link while there is none", () => {
  show(OPEN, null);

  expect(
    screen.getByText(/yalnızca görüşmenin Google Meet bağlantısına/),
  ).toBeInTheDocument();
});

it("once consent is fixed, says whether it is recorded and opens a stored recording", () => {
  show({
    changeable: false,
    mine: true,
    theirs: true,
    transcriptReady: true,
    reportReady: true,
  });

  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  expect(screen.getByText("Bu görüşme kaydediliyor.")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Dökümü ve raporu gör" }),
  ).toHaveAttribute("href", "/student/appointments/meeting-1/recording");
});

it("a session that won't be recorded says so, without a link", () => {
  show({ ...OPEN, changeable: false, mine: true });

  expect(screen.getByText("Bu görüşme kaydedilmiyor.")).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
