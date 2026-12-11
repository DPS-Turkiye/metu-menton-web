import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { SessionRecordingCard } from "@/components/student/ia/session-recording-card";
import type { AppointmentRecording } from "@/interfaces/appointment";
import {
  deleteSessionRecording,
  setSessionRecordingConsent,
  stopSessionRecording,
} from "@/lib/client/student-appointments";
import { peerAppointment } from "@test/fixtures/student-appointments";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/student-appointments", () => ({
  setSessionRecordingConsent: vi.fn(),
  stopSessionRecording: vi.fn(),
  deleteSessionRecording: vi.fn(),
}));

const OPEN: AppointmentRecording = {
  changeable: true,
  withinHours: true,
  sharedRoom: false,
  mine: false,
  theirs: false,
  transcriptReady: false,
  reportReady: false,
  missed: false,
  expired: false,
  stoppable: false,
  stopped: false,
  deletable: false,
  deleted: false,
  transcriptRetrying: false,
  transcriptFailed: false,
};

beforeEach(() => {
  vi.mocked(stopSessionRecording).mockReset();
  vi.mocked(deleteSessionRecording).mockReset();
  vi.mocked(setSessionRecordingConsent)
    .mockReset()
    .mockResolvedValue({ ...OPEN, mine: true });
});

function show(recording: AppointmentRecording, onlineUrl?: string | null) {
  const appointment = peerAppointment(
    onlineUrl === undefined ? { recording } : { recording, onlineUrl },
  );
  return renderWithQueryClient(
    <SessionRecordingCard appointment={appointment} recording={recording} />,
  );
}

it("reloads Randevularım and the home's next-session card after a consent", async () => {
  const user = userEvent.setup();
  const { queryClient } = show(OPEN);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");

  await user.click(screen.getByRole("switch"));

  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["student-home"] }),
  );
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["student-appointments"],
  });
});

it("shows the consent text and sends the viewer's consent when switched on", async () => {
  const user = userEvent.setup();
  show(OPEN);

  expect(screen.getByText(/bir kayıt botu katılır/)).toBeInTheDocument();
  expect(screen.getByText(/dış bir yapay zekâ hizmetine/)).toBeInTheDocument();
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
    withinHours: true,
    sharedRoom: false,
    mine: true,
    theirs: true,
    transcriptReady: true,
    reportReady: true,
    missed: false,
    expired: false,
    stoppable: false,
    stopped: false,
    deletable: false,
    deleted: false,
    transcriptRetrying: false,
    transcriptFailed: false,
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

it("outside the bot's hours offers no consent to give", () => {
  show({ ...OPEN, withinHours: false });

  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  expect(
    screen.getByText(/Kayıt botu bu görüşmenin saatinde çalışmıyor/),
  ).toBeInTheDocument();
});

it("outside the bot's hours a consent given earlier can still be taken back", async () => {
  const user = userEvent.setup();
  show({ ...OPEN, withinHours: false, mine: true, theirs: true });

  expect(screen.queryByText(/İkiniz de onay verdiniz/)).not.toBeInTheDocument();
  await user.click(screen.getByRole("switch"));

  await waitFor(() =>
    expect(setSessionRecordingConsent).toHaveBeenCalledWith("meeting-1", false),
  );
});

it("says when the transcript is still being fetched, and when that was given up", () => {
  const ended = { ...OPEN, changeable: false, mine: true, theirs: true };
  const { unmount } = show({ ...ended, transcriptRetrying: true });
  expect(
    screen.getByText(
      "Görüşmenin dökümü henüz alınamadı; birkaç gün boyunca yeniden denenecek.",
    ),
  ).toBeInTheDocument();
  unmount();

  show({ ...ended, transcriptFailed: true });
  expect(
    screen.getByText(
      "Görüşmenin dökümü alınamadı, bu yüzden bu görüşmenin dökümü ve raporu yok.",
    ),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(
      "Kayıt botu bu görüşmeye katılamadı; görüşme kaydedilmedi.",
    ),
  ).not.toBeInTheDocument();
});

it("says when the bot couldn't join a session both agreed to record", () => {
  show({ ...OPEN, changeable: false, mine: true, theirs: true, missed: true });

  expect(
    screen.getByText(
      "Kayıt botu bu görüşmeye katılamadı; görüşme kaydedilmedi.",
    ),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Bu görüşme kaydediliyor."),
  ).not.toBeInTheDocument();
});

it("a session whose Meet link another meeting nearby uses offers no consent and says why", () => {
  show({ ...OPEN, sharedRoom: true });

  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  expect(
    screen.getByText(/başka bir görüşmede de kullanılıyor/),
  ).toBeInTheDocument();
});

it("after the retention period says the recording was deleted, not missed", () => {
  show({
    ...OPEN,
    changeable: false,
    mine: true,
    theirs: true,
    missed: false,
    expired: true,
    stoppable: false,
    stopped: false,
    deletable: false,
    deleted: false,
    transcriptRetrying: false,
    transcriptFailed: false,
  });

  expect(
    screen.getByText(/saklama süresi \(90 gün\) dolduğu için silindi/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/katılamadı/)).not.toBeInTheDocument();
});

const LIVE: AppointmentRecording = {
  ...OPEN,
  changeable: false,
  mine: true,
  theirs: true,
  stoppable: true,
  deletable: true,
};

it("either person stops the bot during the session", async () => {
  const user = userEvent.setup();
  vi.mocked(stopSessionRecording).mockResolvedValue({ ...LIVE, stopped: true });
  const { queryClient } = show(LIVE);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");

  expect(
    screen.getByText(/Bağlantıyı veya saati değiştirmek için kaydı durdurun/),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Kaydı durdur" }));

  await waitFor(() =>
    expect(stopSessionRecording).toHaveBeenCalledWith("meeting-1"),
  );
  // The home's next-session card shows the same recording, so it reloads too.
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["student-home"] }),
  );
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["student-appointments"],
  });
});

it("deletes the recording only after asking once more", async () => {
  const user = userEvent.setup();
  vi.mocked(deleteSessionRecording).mockResolvedValue({
    ...LIVE,
    deleted: true,
  });
  const { queryClient } = show({ ...LIVE, stoppable: false });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");

  await user.click(screen.getByRole("button", { name: "Kaydı sil" }));
  expect(deleteSessionRecording).not.toHaveBeenCalled();
  expect(screen.getByText(/ikiniz için de silinecek/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Vazgeç" }));
  expect(
    screen.queryByText(/ikiniz için de silinecek/),
  ).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Kaydı sil" }));
  await user.click(screen.getByRole("button", { name: "Evet, sil" }));

  await waitFor(() =>
    expect(deleteSessionRecording).toHaveBeenCalledWith("meeting-1"),
  );
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["student-home"] }),
  );
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["student-appointments"],
  });
});

it("shows the other person that the recording was stopped or deleted, without its contents", () => {
  show({ ...LIVE, stoppable: false, stopped: true, deletable: false });
  expect(screen.getByText(/görüşme sırasında durduruldu/)).toBeInTheDocument();
});

it("a deleted recording says so and offers nothing to open", () => {
  show({
    ...LIVE,
    stoppable: false,
    deletable: false,
    deleted: true,
    transcriptReady: false,
  });

  expect(screen.getByText("Bu görüşmenin kaydı silindi.")).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
