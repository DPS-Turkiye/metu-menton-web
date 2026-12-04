import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PeerMentoringRequests } from "@/components/student/peer-mentoring-requests";
import { AppointmentStatus } from "@/interfaces/appointment";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  PeerTopicCategory,
  type PeerMentoringRequest,
} from "@/interfaces/peer-mentoring";
import { ClientApiError } from "@/lib/client/api";
import {
  getMentorAvailability,
  scheduleMeeting,
  withdrawMentorRequest,
} from "@/lib/client/mentor-requests";
import { getPeerMentoringRequests } from "@/lib/client/peer-mentoring";
import { getStudentAppointments } from "@/lib/client/student-appointments";
import { itemAt } from "@test/fixtures/list-assertions";
import { peerAppointment } from "@test/fixtures/student-appointments";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock(
  "@/hooks/use-office-hours-open",
  () => import("@test/mocks/office-hours-open"),
);
vi.mock("@/lib/client/peer-mentoring", () => ({
  getPeerMentoringRequests: vi.fn(),
}));
vi.mock("@/lib/client/student-appointments", () => ({
  getStudentAppointments: vi.fn(),
}));
vi.mock("@/lib/client/mentor-requests", () => ({
  getMentorAvailability: vi.fn(),
  scheduleMeeting: vi.fn(),
  withdrawMentorRequest: vi.fn(),
}));

function request(
  id: string,
  mentorName: string,
  status: MentorshipRequestStatus,
): PeerMentoringRequest {
  return {
    id,
    mentor: { userId: `${id}-mentor`, fullName: mentorName, department: null },
    mentee: { userId: "student-1", fullName: "Ayşe Yılmaz", department: null },
    category: PeerTopicCategory.CareerInternship,
    message: "Staj başvurusu için CV'me bakar mısın?",
    status,
    createdAt: "2026-11-05T10:00:00.000Z",
    acceptedAt:
      status === MentorshipRequestStatus.Accepted
        ? "2026-11-03T12:00:00+03:00"
        : null,
    // Sat 14 Nov 2099, 13:00 in Turkey.
    proposedStartsAt: "2099-11-14T10:00:00Z",
    format: null,
  };
}

const SLOT = {
  id: "slot-1",
  startsAt: "2026-11-12T08:00:00.000Z",
  durationMinutes: 30,
  booked: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  // "Sıradaki görüşme" only counts meetings still to come, so the list is read at a fixed moment.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-09T09:00:00.000Z"));
  vi.mocked(getPeerMentoringRequests).mockResolvedValue([
    request("request-1", "Zeynep Demir", MentorshipRequestStatus.Accepted),
    request("request-2", "Mehmet Kaya", MentorshipRequestStatus.Accepted),
    request("request-3", "Deniz Ak", MentorshipRequestStatus.Pending),
    request("request-4", "Selin Uçar", MentorshipRequestStatus.Declined),
  ]);
  vi.mocked(getStudentAppointments).mockResolvedValue([
    peerAppointment({ requestId: "request-2" }),
  ]);
  vi.mocked(getMentorAvailability).mockResolvedValue([SLOT]);
  vi.mocked(scheduleMeeting).mockResolvedValue({
    id: "meeting-9",
    mentorshipRequestId: "request-1",
    scheduledAt: SLOT.startsAt,
    durationMinutes: 30,
    meetLink: null,
    status: "SCHEDULED",
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const onFindAnother = vi.fn();

function renderMine() {
  return renderWithQueryClient(
    <PeerMentoringRequests onFindAnother={onFindAnother} />,
  );
}

async function activeMentorship(name: string) {
  const active = await screen.findByRole("region", { name: /Aktif mentorluk/ });
  return within(active).getByRole("article", { name });
}

describe("Mentorluk Al › Aldığım mentorluklar", () => {
  it("shows accepted requests as active mentorships, with the next meeting or a way to plan one", async () => {
    renderMine();

    const unbooked = await activeMentorship("Zeynep Demir");
    expect(
      await within(unbooked).findByRole("button", { name: "Görüşme planla" }),
    ).toBeVisible();
    expect(
      within(unbooked).getByRole("link", { name: "Profili gör, Zeynep Demir" }),
    ).toHaveAttribute(
      "href",
      "/student/peer-mentoring/mentors/request-1-mentor",
    );

    const booked = await activeMentorship("Mehmet Kaya");
    expect(within(booked).getByText("Sıradaki görüşme")).toBeVisible();
    expect(
      within(booked).getByRole("link", { name: "Randevuya git" }),
    ).toHaveAttribute("href", "/student/appointments");
    expect(within(booked).queryByRole("button")).toBeNull();
  });

  it("says since when each mentorship has run, with the month's own Turkish suffix", async () => {
    renderMine();

    const mentorship = await activeMentorship("Zeynep Demir");
    expect(
      within(mentorship).getByText("Kariyer ve Staj · 3 Kasım'dan beri"),
    ).toBeVisible();
  });

  it("never shows a cancelled or past meeting as the next one, and offers to plan one instead", async () => {
    vi.mocked(getStudentAppointments).mockResolvedValue([
      peerAppointment({
        id: "cancelled",
        requestId: "request-1",
        status: AppointmentStatus.Cancelled,
      }),
      peerAppointment({
        id: "held",
        requestId: "request-1",
        startsAt: "2026-11-02T09:00:00.000Z",
        endsAt: "2026-11-02T09:45:00.000Z",
      }),
      peerAppointment({ requestId: "request-2" }),
    ]);
    renderMine();

    const zeynep = await activeMentorship("Zeynep Demir");
    expect(
      await within(zeynep).findByRole("button", { name: "Görüşme planla" }),
    ).toBeVisible();
    expect(within(zeynep).queryByText("Sıradaki görüşme")).toBeNull();
    const mehmet = await activeMentorship("Mehmet Kaya");
    expect(within(mehmet).getByText("Sıradaki görüşme")).toBeVisible();
  });

  it("lists the other requests with their status, offers to withdraw a pending one, and another mentor after a decline", async () => {
    const user = userEvent.setup();
    renderMine();

    const waiting = await screen.findByRole("region", {
      name: "Bekleyen talep",
    });
    const pending = itemAt(within(waiting).getAllByRole("listitem"), 0);
    expect(pending).toHaveTextContent("Deniz Ak");
    expect(pending).toHaveTextContent("Onay Bekliyor");
    expect(pending).toHaveTextContent(
      "İlk görüşme önerisi: Cmt 14 Kas · 13:00",
    );
    expect(within(pending).getAllByRole("button")).toHaveLength(1);
    expect(
      within(pending).getByRole("button", {
        name: "Talebi geri çek, Deniz Ak",
      }),
    ).toBeVisible();
    const past = screen.getByRole("region", { name: "Geçmiş" });
    const declined = itemAt(within(past).getAllByRole("listitem"), 0);
    expect(declined).toHaveTextContent("Reddedildi");
    expect(declined).not.toHaveTextContent("İlk görüşme önerisi");
    expect(
      within(declined).queryByRole("button", { name: /Talebi geri çek/ }),
    ).toBeNull();
    await user.click(
      within(declined).getByRole("button", { name: "Başka mentor bul" }),
    );
    expect(onFindAnother).toHaveBeenCalledTimes(1);
  });

  it("withdraws a pending request only after the student confirms, then reloads the list", async () => {
    const user = userEvent.setup();
    renderMine();
    const withdraw = await screen.findByRole("button", {
      name: "Talebi geri çek, Deniz Ak",
    });

    await user.click(withdraw);
    let dialog = screen.getByRole("dialog", {
      name: "Talebi geri çekmek istiyor musun?",
    });
    expect(dialog).toHaveTextContent("Deniz Ak artık yanıt veremez");
    await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(withdrawMentorRequest).not.toHaveBeenCalled();

    await user.click(withdraw);
    dialog = screen.getByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi geri çek" }),
    );
    expect(withdrawMentorRequest).toHaveBeenCalledWith("request-3");
    expect(await screen.findByText("Talebini geri çektin.")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(getPeerMentoringRequests).toHaveBeenCalledTimes(2);
  });

  it("keeps the confirmation open with the reason when the withdrawal is refused", async () => {
    vi.mocked(withdrawMentorRequest).mockRejectedValueOnce(
      new ClientApiError("Bu talep artık geri çekilemez.", 400),
    );
    const user = userEvent.setup();
    renderMine();
    await user.click(
      await screen.findByRole("button", { name: "Talebi geri çek, Deniz Ak" }),
    );
    const dialog = screen.getByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi geri çek" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Bu talep artık geri çekilemez.",
    );
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(getPeerMentoringRequests).toHaveBeenCalledTimes(1);
  });

  it("says so when the student has no request yet", async () => {
    vi.mocked(getPeerMentoringRequests).mockResolvedValueOnce([]);
    renderMine();
    expect(
      await screen.findByText(/Henüz bir mentorluk talebin yok/),
    ).toBeVisible();
  });

  it("books one of the mentor's open times, then refreshes the appointments and closes", async () => {
    const user = userEvent.setup();
    renderMine();
    await user.click(
      await within(await activeMentorship("Zeynep Demir")).findByRole(
        "button",
        { name: "Görüşme planla" },
      ),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: "Zeynep Demir ile randevu al",
      }),
    ).toBeVisible();
    expect(getMentorAvailability).toHaveBeenCalledWith("request-1");
    await user.click(
      await within(dialog).findByRole("button", { name: /30 dk/ }),
    );

    expect(scheduleMeeting).toHaveBeenCalledWith({
      id: "request-1",
      slotId: "slot-1",
    });
    expect(await screen.findByText("Randevun oluşturuldu.")).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(getStudentAppointments).toHaveBeenCalledTimes(2);
  });

  it("says so when the mentor has no open time, and shows a refused booking", async () => {
    vi.mocked(getMentorAvailability).mockResolvedValueOnce([]);
    const user = userEvent.setup();
    const { unmount } = renderMine();
    await user.click(
      await within(await activeMentorship("Zeynep Demir")).findByRole(
        "button",
        { name: "Görüşme planla" },
      ),
    );
    expect(
      await screen.findByText(/Mentorunun şu an açık saati yok/),
    ).toBeVisible();
    unmount();

    vi.mocked(scheduleMeeting).mockRejectedValueOnce(
      new ClientApiError(
        "Bu saat az önce doldu. Lütfen başka bir saat seç.",
        400,
      ),
    );
    renderMine();
    await user.click(
      await within(await activeMentorship("Zeynep Demir")).findByRole(
        "button",
        { name: "Görüşme planla" },
      ),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      await within(dialog).findByRole("button", { name: /30 dk/ }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Bu saat az önce doldu",
    );
    expect(screen.getByRole("dialog")).toBeVisible();
  });
});
