import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { SessionMeetLinkField } from "@/components/student/ia/session-meet-link-field";
import { AppointmentSide } from "@/interfaces/appointment";
import { updateMeeting } from "@/lib/client/meetings";
import { meetingFixture } from "@test/fixtures/startup-meetings";
import { peerAppointment } from "@test/fixtures/student-appointments";
import {
  createTestQueryClient,
  InLocale,
  renderWithQueryClient,
} from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ updateMeeting: vi.fn() }));

beforeEach(() => {
  vi.mocked(updateMeeting).mockReset();
});

function show(onlineUrl: string | null) {
  renderWithQueryClient(
    <SessionMeetLinkField
      appointment={peerAppointment({ side: AppointmentSide.Mentor, onlineUrl })}
    />,
  );
  return screen.getByRole("textbox", { name: "Google Meet bağlantısı" });
}

it("saves a Google Meet link on the session", async () => {
  const user = userEvent.setup();
  const input = show(null);
  const save = screen.getByRole("button", { name: "Bağlantıyı kaydet" });
  expect(save).toBeDisabled();

  await user.type(input, " meet.google.com/abc-defg-hij ");
  await user.click(save);

  await waitFor(() =>
    expect(updateMeeting).toHaveBeenCalledWith("meeting-1", {
      meetLink: "meet.google.com/abc-defg-hij",
    }),
  );
});

it("refuses a link that isn't a Google Meet one before sending it", async () => {
  const user = userEvent.setup();
  const input = show(null);

  await user.type(input, "https://zoom.us/j/123");
  await user.click(screen.getByRole("button", { name: "Bağlantıyı kaydet" }));

  expect(screen.getByRole("alert")).toHaveTextContent(
    "Bir Google Meet bağlantısı gir",
  );
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription(
    expect.stringContaining("Bir Google Meet bağlantısı gir"),
  );
  expect(updateMeeting).not.toHaveBeenCalled();
});

it("clears a saved link, and shows the backend's answer when it fails", async () => {
  const user = userEvent.setup();
  vi.mocked(updateMeeting).mockRejectedValue(new Error("Kaydedilemedi"));
  const input = show("https://meet.google.com/abc-defg-hij");
  expect(input).toHaveValue("https://meet.google.com/abc-defg-hij");

  await user.clear(input);
  await user.click(screen.getByRole("button", { name: "Bağlantıyı kaydet" }));

  expect(updateMeeting).toHaveBeenCalledWith("meeting-1", { meetLink: "" });
  expect(await screen.findByRole("alert")).toHaveTextContent("Kaydedilemedi");
});

/** The field as a screen polls it: the same session, re-rendered with whatever link the last load brought. */
function polled(onlineUrl: string | null) {
  const queryClient = createTestQueryClient();
  const ui = (url: string | null) => (
    <QueryClientProvider client={queryClient}>
      <InLocale locale="tr">
        <SessionMeetLinkField
          appointment={peerAppointment({
            side: AppointmentSide.Mentor,
            onlineUrl: url,
          })}
        />
      </InLocale>
    </QueryClientProvider>
  );
  const view = render(ui(onlineUrl));
  return {
    queryClient,
    input: screen.getByRole("textbox", { name: "Google Meet bağlantısı" }),
    land: (url: string | null) => view.rerender(ui(url)),
  };
}

it("shows a link that lands on a poll while nothing was typed", () => {
  const { input, land } = polled(null);

  land("https://meet.google.com/abc-defg-hij");

  expect(input).toHaveValue("https://meet.google.com/abc-defg-hij");
  expect(
    screen.getByRole("button", { name: "Bağlantıyı kaydet" }),
  ).toBeDisabled();
});

it("keeps a half-typed link when another one lands on a poll", async () => {
  const user = userEvent.setup();
  const { input, land } = polled(null);
  await user.type(input, "meet.google.com/xyz");

  land("https://meet.google.com/abc-defg-hij");

  expect(input).toHaveValue("meet.google.com/xyz");
  expect(
    screen.getByRole("button", { name: "Bağlantıyı kaydet" }),
  ).toBeEnabled();
});

it("reloads both appointment screens after a save and then shows the saved link", async () => {
  const user = userEvent.setup();
  const { queryClient, input, land } = polled(null);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");

  await user.type(input, "meet.google.com/abc-defg-hij");
  await user.click(screen.getByRole("button", { name: "Bağlantıyı kaydet" }));

  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["student-home"] }),
  );
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["student-appointments"],
  });
  // The reload brings the link back in Meet's own form, and the field follows it.
  land("https://meet.google.com/abc-defg-hij");
  await waitFor(() =>
    expect(input).toHaveValue("https://meet.google.com/abc-defg-hij"),
  );
});

it("follows a link that lands after what was typed has been erased again", async () => {
  const user = userEvent.setup();
  const { input, land } = polled(null);
  await user.type(input, "meet");
  await user.clear(input);

  land("https://meet.google.com/abc-defg-hij");

  expect(input).toHaveValue("https://meet.google.com/abc-defg-hij");
  expect(
    screen.getByRole("button", { name: "Bağlantıyı kaydet" }),
  ).toBeDisabled();
});

it("keeps what is typed while a save is on its way", async () => {
  const user = userEvent.setup();
  let finish: () => void = () => undefined;
  vi.mocked(updateMeeting).mockReturnValue(
    new Promise((resolve) => {
      finish = () =>
        resolve(meetingFixture("meeting-1", "2026-11-10T11:00:00.000Z"));
    }),
  );
  const { queryClient, input } = polled(null);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  await user.type(input, "meet.google.com/abc-defg-hij");
  await user.click(screen.getByRole("button", { name: "Bağlantıyı kaydet" }));

  await user.type(input, "x");
  finish();

  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["student-home"] }),
  );
  expect(input).toHaveValue("meet.google.com/abc-defg-hijx");
});

it("gives way to a link that landed while typing once what was typed is erased, so Save can't clear it unseen", async () => {
  const user = userEvent.setup();
  const { input, land } = polled(null);
  await user.type(input, "meet");
  land("https://meet.google.com/abc-defg-hij");
  expect(input).toHaveValue("meet");

  await user.clear(input);

  expect(input).toHaveValue("https://meet.google.com/abc-defg-hij");
  expect(
    screen.getByRole("button", { name: "Bağlantıyı kaydet" }),
  ).toBeDisabled();
});

it("still removes a shown link erased one character at a time", async () => {
  const user = userEvent.setup();
  const link = "https://meet.google.com/abc-defg-hij";
  const { input } = polled(link);

  await user.type(input, "{Backspace}".repeat(link.length));

  expect(input).toHaveValue("");
  await user.click(screen.getByRole("button", { name: "Bağlantıyı kaydet" }));
  await waitFor(() =>
    expect(updateMeeting).toHaveBeenCalledWith("meeting-1", { meetLink: "" }),
  );
});
