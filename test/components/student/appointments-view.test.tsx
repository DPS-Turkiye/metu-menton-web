import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StudentAppointmentsView } from "@/components/student/appointments-view";
import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
} from "@/interfaces/appointment";
import {
  PeerSessionCancelCategory,
  PeerTopicCategory,
} from "@/interfaces/peer-mentoring";
import { PeerMeetingFormat } from "@/interfaces/peer-reports";
import { ClientApiError } from "@/lib/client/api";
import {
  postMeetingFeedback,
  setMeetingHeld,
  setMeetingNoShow,
} from "@/lib/client/meetings";
import { withdrawMentorRequest } from "@/lib/client/mentor-requests";
import { cancelPeerSession } from "@/lib/client/peer-mentoring";
import { getStudentAppointments } from "@/lib/client/student-appointments";
import {
  answerOfficeHoursAlternative,
  cancelStudentOfficeHoursAppointment,
} from "@/lib/client/student-office-hours";
import { useToastStore } from "@/stores/toast-store";
import {
  APPOINTMENTS_NOW,
  peerAppointment,
  STUDENT_APPOINTMENTS,
} from "@test/fixtures/student-appointments";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock(
  "@/hooks/use-office-hours-open",
  () => import("@test/mocks/office-hours-open"),
);
vi.mock("@/lib/client/student-appointments", () => ({
  getStudentAppointments: vi.fn(),
}));
vi.mock("@/lib/client/mentor-requests", () => ({
  withdrawMentorRequest: vi.fn(),
}));
vi.mock("@/lib/client/peer-mentoring", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/peer-mentoring")>()),
  cancelPeerSession: vi.fn(),
}));
vi.mock("@/lib/client/meetings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/meetings")>()),
  postMeetingFeedback: vi.fn(),
  setMeetingHeld: vi.fn(),
  setMeetingNoShow: vi.fn(),
}));
vi.mock("@/lib/client/student-office-hours", () => ({
  answerOfficeHoursAlternative: vi.fn(),
  cancelStudentOfficeHoursAppointment: vi.fn(),
}));

const alternative = peerAppointment({
  id: "alt",
  requestId: null,
  kind: AppointmentKind.OfficeHours,
  category: null,
  status: AppointmentStatus.AlternativeProposed,
  topic: "CV ve yüksek lisans seçenekleri",
  counterpart: {
    userId: "academician-1",
    fullName: "Ahmet Kaya",
    title: "Prof. Dr.",
    department: null,
  },
  startsAt: "2026-11-12T11:00:00.000Z",
  endsAt: "2026-11-12T11:30:00.000Z",
  alternative: {
    startsAt: "2026-11-13T07:30:00.000Z",
    endsAt: "2026-11-13T08:00:00.000Z",
  },
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(APPOINTMENTS_NOW);
  vi.mocked(getStudentAppointments)
    .mockReset()
    .mockResolvedValue(structuredClone([...STUDENT_APPOINTMENTS, alternative]));
});

afterEach(() => {
  vi.useRealTimers();
});

async function panel() {
  return screen.findByRole("tabpanel");
}

describe("StudentAppointmentsView", () => {
  it("lists the confirmed sessions ahead and marks the first for the tour", async () => {
    const { container } = renderWithQueryClient(<StudentAppointmentsView />);

    const list = within(await panel()).getAllByRole("article");
    expect(list).toHaveLength(2);
    expect(
      within(list[0] ?? document.body).getByText("Mert Yılmaz"),
    ).toBeVisible();
    expect(
      container.querySelector('[data-tour="appointments-first-row"]'),
    ).toBe(list[0]);
    expect(screen.getByRole("tab", { name: /Yaklaşan/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("puts the join button on a confirmed session with a link, highlighted from 15 minutes before", async () => {
    const online = {
      status: AppointmentStatus.Confirmed,
      format: PeerMeetingFormat.Online,
      onlineUrl: "https://meet.google.com/abc-defg-hij",
    };
    vi.mocked(getStudentAppointments).mockResolvedValue([
      peerAppointment({
        ...online,
        id: "soon",
        counterpart: {
          userId: "student-7",
          fullName: "Deniz Yurt",
          title: null,
          department: null,
        },
        // Ten minutes after APPOINTMENTS_NOW.
        startsAt: "2026-11-09T09:10:00.000Z",
        endsAt: "2026-11-09T09:55:00.000Z",
      }),
      peerAppointment({
        ...online,
        id: "later",
        counterpart: {
          userId: "student-8",
          fullName: "Selin Uçar",
          title: null,
          department: null,
        },
        startsAt: "2026-11-11T09:00:00.000Z",
        endsAt: "2026-11-11T09:45:00.000Z",
      }),
      peerAppointment({
        ...online,
        id: "in-person",
        format: PeerMeetingFormat.InPerson,
        place: "Kütüphane",
        counterpart: {
          userId: "student-9",
          fullName: "Kerem Ateş",
          title: null,
          department: null,
        },
        startsAt: "2026-11-12T09:00:00.000Z",
        endsAt: "2026-11-12T09:45:00.000Z",
      }),
    ]);
    renderWithQueryClient(<StudentAppointmentsView />);

    const [soon, later, inPerson] = within(await panel()).getAllByRole(
      "article",
    );
    const soonJoin = within(soon ?? document.body).getByRole("link", {
      name: /görüşmeye katıl/i,
    });
    expect(soonJoin).toHaveAttribute(
      "href",
      "https://meet.google.com/abc-defg-hij",
    );
    expect(soonJoin.className).toContain("bg-action-primary-bg");
    const laterJoin = within(later ?? document.body).getByRole("link", {
      name: /görüşmeye katıl/i,
    });
    expect(laterJoin.className).not.toContain("bg-action-primary-bg");
    expect(
      within(inPerson ?? document.body).queryByRole("link", {
        name: /görüşmeye katıl/i,
      }),
    ).toBeNull();
  });

  it("lights the join button up 15 minutes before the start and takes it away at the end, as the clock moves", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(APPOINTMENTS_NOW);
    vi.mocked(getStudentAppointments).mockResolvedValue([
      peerAppointment({
        status: AppointmentStatus.Confirmed,
        format: PeerMeetingFormat.Online,
        onlineUrl: "https://meet.google.com/abc-defg-hij",
        // Twenty minutes after APPOINTMENTS_NOW, for ten minutes.
        startsAt: "2026-11-09T09:20:00.000Z",
        endsAt: "2026-11-09T09:30:00.000Z",
      }),
    ]);
    renderWithQueryClient(<StudentAppointmentsView />);
    const join = () =>
      within(screen.getByRole("tabpanel")).queryByRole("link", {
        name: /görüşmeye katıl/i,
      });
    const minutes = (count: number) =>
      act(() => {
        vi.advanceTimersByTime(count * 60_000);
      });

    await panel();
    expect(join()?.className).not.toContain("bg-action-primary-bg");

    // 09:04: not yet. 09:05: fifteen minutes before, without a reload.
    minutes(4);
    expect(join()?.className).not.toContain("bg-action-primary-bg");
    minutes(1);
    expect(join()?.className).toContain("bg-action-primary-bg");

    // 09:30: the session is over, and the button goes.
    minutes(25);
    expect(join()).toBeNull();
    expect(getStudentAppointments).toHaveBeenCalledTimes(1);
  });

  it("shows the requested and the proposed time of a request", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Talepler/ }));

    const card = within(await panel()).getByRole("article");
    expect(within(card).getByText("Prof. Dr. Ahmet Kaya")).toBeVisible();
    expect(within(card).getByText("Talep ettiğin")).toBeVisible();
    expect(within(card).getByText("Önerilen")).toBeVisible();
    expect(within(card).getByText("Alternatif Saat Önerildi")).toBeVisible();
  });

  it("lets the student accept an Office Hours alternative time", async () => {
    vi.mocked(answerOfficeHoursAlternative).mockResolvedValue({
      ...alternative,
      status: AppointmentStatus.Confirmed,
    });
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Talepler/ }));
    const card = within(await panel()).getByRole("article");
    expect(within(card).getByRole("button", { name: "Reddet" })).toBeVisible();
    await userEvent.click(
      within(card).getByRole("button", { name: "Önerilen saati kabul et" }),
    );
    expect(answerOfficeHoursAlternative).toHaveBeenCalledWith(
      "alt",
      true,
      alternative.alternative?.startsAt ?? null,
    );
    expect(
      await screen.findByText(
        "Önerilen saati kabul ettin; randevun onaylandı.",
      ),
    ).toBeVisible();
  });

  it("lets the student decline an alternative, which withdraws the request", async () => {
    vi.mocked(answerOfficeHoursAlternative).mockResolvedValue({
      ...alternative,
      status: AppointmentStatus.Withdrawn,
    });
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Talepler/ }));
    const card = within(await panel()).getByRole("article");
    await userEvent.click(within(card).getByRole("button", { name: "Reddet" }));
    expect(answerOfficeHoursAlternative).toHaveBeenCalledWith(
      "alt",
      false,
      null,
    );
    expect(
      await screen.findByText(
        "Önerilen saati reddettin; talebin geri çekildi.",
      ),
    ).toBeVisible();
  });

  it("shows every offered time with the academician's note and takes the one picked", async () => {
    const times = [
      {
        startsAt: "2026-11-13T07:30:00.000Z",
        endsAt: "2026-11-13T08:00:00.000Z",
      },
      {
        startsAt: "2026-11-16T08:00:00.000Z",
        endsAt: "2026-11-16T08:30:00.000Z",
      },
      {
        startsAt: "2026-11-17T12:00:00.000Z",
        endsAt: "2026-11-17T12:30:00.000Z",
      },
    ];
    vi.mocked(getStudentAppointments).mockResolvedValue([
      {
        ...alternative,
        alternatives: times,
        counterpartMessage: "Perşembe dolu, bunlardan biri olur mu?",
        canAcceptAlternative: true,
        canWithdraw: false,
      },
    ]);
    vi.mocked(answerOfficeHoursAlternative).mockResolvedValue({
      ...alternative,
      status: AppointmentStatus.Confirmed,
    });
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Talepler/ }));
    const card = within(await panel()).getByRole("article");

    expect(
      within(card).getByText("“Perşembe dolu, bunlardan biri olur mu?”"),
    ).toBeVisible();
    expect(
      within(card).queryByRole("button", { name: "Reddet" }),
    ).not.toBeInTheDocument();
    const accepts = within(card).getAllByRole("button", {
      name: /önerisini kabul et$/,
    });
    expect(accepts).toHaveLength(3);
    await userEvent.click(accepts[1] ?? document.body);
    expect(answerOfficeHoursAlternative).toHaveBeenCalledWith(
      "alt",
      true,
      times[1]?.startsAt,
    );
  });

  it("gives the reason a cancelled appointment was called off", async () => {
    vi.mocked(getStudentAppointments).mockResolvedValue([
      {
        ...alternative,
        status: AppointmentStatus.Cancelled,
        alternative: null,
        rejectReason: "Fakülte kurulu",
        canAcceptAlternative: false,
      },
    ]);
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Geçmiş/ }));
    const card = within(await panel()).getByRole("article");
    expect(within(card).getByText("Gerekçe: Fakülte kurulu")).toBeVisible();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
  });

  describe("cancelling a booked Office Hours meeting", () => {
    const booked = {
      ...alternative,
      id: "booked",
      status: AppointmentStatus.Confirmed,
      alternative: null,
      startsAt: "2026-11-10T11:00:00.000Z",
      endsAt: "2026-11-10T11:30:00.000Z",
      canCancel: true,
    };

    beforeEach(() => {
      vi.mocked(getStudentAppointments).mockResolvedValue([booked]);
      vi.mocked(cancelStudentOfficeHoursAppointment)
        .mockReset()
        .mockResolvedValue();
    });

    async function openDialog() {
      renderWithQueryClient(<StudentAppointmentsView />);
      const card = within(await panel()).getByRole("article");
      await userEvent.click(
        within(card).getByRole("button", { name: "Randevuyu iptal et" }),
      );
      return screen.getByRole("dialog", {
        name: "Randevuyu iptal etmek istiyor musun?",
      });
    }

    it("asks first, then cancels with the reason the student gave", async () => {
      const dialog = await openDialog();
      expect(
        within(dialog).getByText(
          "Prof. Dr. Ahmet Kaya bildirim alır. Bu işlem geri alınamaz.",
        ),
      ).toBeVisible();

      await userEvent.type(
        within(dialog).getByRole("textbox", {
          name: "İptal nedeni (opsiyonel)",
        }),
        "  Sınavım çakıştı  ",
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Randevuyu İptal Et" }),
      );

      expect(cancelStudentOfficeHoursAppointment).toHaveBeenCalledWith(
        "booked",
        "Sınavım çakıştı",
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("sends no reason when none was written", async () => {
      const dialog = await openDialog();
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Randevuyu İptal Et" }),
      );

      expect(cancelStudentOfficeHoursAppointment).toHaveBeenCalledWith(
        "booked",
        null,
      );
    });

    it("keeps the meeting with Vazgeç", async () => {
      const dialog = await openDialog();
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Vazgeç" }),
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(cancelStudentOfficeHoursAppointment).not.toHaveBeenCalled();
    });

    it("keeps the dialog open when the cancel fails", async () => {
      vi.mocked(cancelStudentOfficeHoursAppointment).mockRejectedValue(
        new Error("Görüşme başladı."),
      );
      const dialog = await openDialog();
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Randevuyu İptal Et" }),
      );

      expect(cancelStudentOfficeHoursAppointment).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("dialog")).toBeVisible();
    });

    it("offers no cancel, and no empty action row, once the meeting has started", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        {
          ...booked,
          startsAt: "2026-11-09T08:30:00.000Z",
          endsAt: "2026-11-09T09:30:00.000Z",
        },
      ]);
      renderWithQueryClient(<StudentAppointmentsView />);
      const card = within(await panel()).getByRole("article");

      expect(within(card).queryByRole("button")).not.toBeInTheDocument();
      // The card ends with its actions row when it has one; a started meeting leaves no empty row behind.
      expect(card.lastElementChild).not.toBeEmptyDOMElement();
    });

    it("offers no cancel unless the backend allows it", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        { ...booked, canCancel: false },
      ]);
      renderWithQueryClient(<StudentAppointmentsView />);
      const card = within(await panel()).getByRole("article");

      expect(
        within(card).queryByRole("button", { name: "Randevuyu iptal et" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("cancelling a booked peer session", () => {
    // Tue 10 Nov 2026, 14:00 in Turkey; the student is the mentee.
    const session = peerAppointment({
      startsAt: "2026-11-10T11:00:00.000Z",
      endsAt: "2026-11-10T11:45:00.000Z",
    });

    beforeEach(() => {
      vi.mocked(getStudentAppointments).mockResolvedValue([session]);
      vi.mocked(cancelPeerSession).mockReset().mockResolvedValue();
    });

    async function cancelButton() {
      renderWithQueryClient(<StudentAppointmentsView />);
      const card = within(await panel()).getByRole("article");
      return within(card).getByRole("button", {
        name: "Randevuyu iptal et, Zeynep Demir",
      });
    }

    it("asks first, then cancels the session with the reason and reloads the list", async () => {
      await userEvent.click(await cancelButton());
      const dialog = screen.getByRole("dialog", {
        name: "Görüşmeyi iptal etmek istiyor musun?",
      });
      expect(dialog).toHaveTextContent(
        "Zeynep Demir ile Sal 10 Kas 14:00 görüşmen iptal edilir. Mentorluk devam eder ve yeni bir görüşme planlanabilir.",
      );

      expect(
        within(dialog).queryByText(
          "Görüşmeye 24 saatten az kaldı. Bu iptal geç iptal olarak kaydedilir.",
        ),
      ).not.toBeInTheDocument();

      await userEvent.click(
        within(dialog).getByRole("radio", { name: "Sınav / ders" }),
      );
      const note = within(dialog).getByRole("textbox", {
        name: "Açıklama (isteğe bağlı)",
      });
      expect(note).toHaveAccessibleDescription(
        "Açıklamayı yalnızca programın koordinatörleri ve yöneticiler görür; karşı taraf yalnızca iptal nedenini görür. Sağlıkla ilgili ayrıntı yazma.",
      );
      expect(
        within(dialog).getByRole("radiogroup", {
          name: "İptal nedeni (zorunlu)",
        }),
      ).toBeRequired();
      await userEvent.type(note, "  Sınavım\nçakıştı  ");
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Görüşmeyi iptal et" }),
      );

      expect(cancelPeerSession).toHaveBeenCalledWith("meeting-1", {
        category: PeerSessionCancelCategory.ExamOrClass,
        note: "Sınavım\nçakıştı",
      });
      expect(await screen.findByText("Görüşme iptal edildi.")).toBeVisible();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(getStudentAppointments).toHaveBeenCalledTimes(2);
    });

    it("needs a reason category before it cancels", async () => {
      await userEvent.click(await cancelButton());
      const dialog = screen.getByRole("dialog");
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Görüşmeyi iptal et" }),
      );

      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Bir iptal nedeni seç.",
      );
      expect(cancelPeerSession).not.toHaveBeenCalled();

      await userEvent.click(
        within(dialog).getByRole("radio", { name: "Kişisel" }),
      );
      expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
      expect(
        within(dialog).queryByRole("radio", { name: /Sağlık/ }),
      ).not.toBeInTheDocument();
    });

    it("says before confirming that a cancel under 24 hours before the start is a late cancel", async () => {
      // 23 hours after the clock's 9 Nov 09:00.
      vi.mocked(getStudentAppointments).mockResolvedValue([
        {
          ...session,
          startsAt: "2026-11-10T08:00:00.000Z",
          endsAt: "2026-11-10T08:45:00.000Z",
        },
      ]);
      await userEvent.click(await cancelButton());

      expect(
        within(screen.getByRole("dialog")).getByText(
          "Görüşmeye 24 saatten az kaldı. Bu iptal geç iptal olarak kaydedilir.",
        ),
      ).toBeVisible();
    });

    it("opens clean each time: no category left picked, no warning left from another session", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        {
          ...session,
          startsAt: "2026-11-10T08:00:00.000Z",
          endsAt: "2026-11-10T08:45:00.000Z",
        },
      ]);
      const button = await cancelButton();
      await userEvent.click(button);
      let dialog = screen.getByRole("dialog");
      await userEvent.click(
        within(dialog).getByRole("radio", { name: "Kişisel" }),
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Vazgeç" }),
      );

      await userEvent.click(button);
      dialog = screen.getByRole("dialog");
      expect(
        within(dialog).getByRole("radio", { name: "Kişisel" }),
      ).not.toBeChecked();
    });

    it("warns first when the session crossed the 24-hour line while the dialog was open", async () => {
      await userEvent.click(await cancelButton());
      const dialog = screen.getByRole("dialog");
      await userEvent.click(
        within(dialog).getByRole("radio", { name: "Diğer" }),
      );
      // 10 Nov 11:00 is now 23 hours away.
      vi.setSystemTime(new Date("2026-11-09T12:00:00.000Z"));
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Görüşmeyi iptal et" }),
      );

      expect(cancelPeerSession).not.toHaveBeenCalled();
      expect(dialog).toHaveAccessibleDescription(
        "Görüşmeye 24 saatten az kaldı. Bu iptal geç iptal olarak kaydedilir.",
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Görüşmeyi iptal et" }),
      );
      expect(cancelPeerSession).toHaveBeenCalledTimes(1);
    });

    it("says both at once when the 24-hour line passed and no reason is picked", async () => {
      await userEvent.click(await cancelButton());
      const dialog = screen.getByRole("dialog");
      vi.setSystemTime(new Date("2026-11-09T12:00:00.000Z"));
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Görüşmeyi iptal et" }),
      );

      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Bir iptal nedeni seç.",
      );
      expect(dialog).toHaveAccessibleDescription(
        "Görüşmeye 24 saatten az kaldı. Bu iptal geç iptal olarak kaydedilir.",
      );
      expect(cancelPeerSession).not.toHaveBeenCalled();
    });

    it("offers it to the peer mentor too", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        { ...session, side: AppointmentSide.Mentor },
      ]);
      await userEvent.click(await cancelButton());
      const dialog = screen.getByRole("dialog");
      await userEvent.click(
        within(dialog).getByRole("radio", { name: "Mentör müsait değil" }),
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Görüşmeyi iptal et" }),
      );

      expect(cancelPeerSession).toHaveBeenCalledWith("meeting-1", {
        category: PeerSessionCancelCategory.MentorUnavailable,
        note: null,
      });
    });

    it("keeps the dialog open with the reason the backend gave", async () => {
      vi.mocked(cancelPeerSession).mockRejectedValue(
        new Error("Bu görüşme artık iptal edilemez."),
      );
      await userEvent.click(await cancelButton());
      const dialog = screen.getByRole("dialog");
      await userEvent.click(
        within(dialog).getByRole("radio", { name: "Diğer" }),
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Görüşmeyi iptal et" }),
      );

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Bu görüşme artık iptal edilemez.",
      );
      expect(screen.getByRole("dialog")).toBeVisible();
    });

    it("still says why when the refusal's refetch drops the card, and its dialog with it", async () => {
      vi.mocked(cancelPeerSession).mockRejectedValue(
        new Error("Bu görüşme artık iptal edilemez."),
      );
      await userEvent.click(await cancelButton());
      // The other student cancelled it first: the list read after the refusal shows it under Geçmiş.
      vi.mocked(getStudentAppointments).mockResolvedValue([
        { ...session, status: AppointmentStatus.Cancelled },
      ]);
      await userEvent.click(
        within(screen.getByRole("dialog")).getByRole("radio", {
          name: "Diğer",
        }),
      );
      await userEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "Görüşmeyi iptal et",
        }),
      );

      expect(
        await screen.findByText("Bu görüşme artık iptal edilemez."),
      ).toBeVisible();
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      expect(
        screen.getByText("Bu görüşme artık iptal edilemez."),
      ).toBeVisible();
    });

    it("says the session has started instead of asking, when it started after the list was drawn", async () => {
      const button = await cancelButton();
      vi.setSystemTime(new Date("2026-11-10T11:01:00.000Z"));
      await userEvent.click(button);

      expect(
        await screen.findByText("Görüşme başladı; artık iptal edilemez."),
      ).toBeVisible();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(cancelPeerSession).not.toHaveBeenCalled();
    });

    it("offers no cancel once the session has started", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        {
          ...session,
          startsAt: "2026-11-09T08:45:00.000Z",
          endsAt: "2026-11-09T09:30:00.000Z",
        },
      ]);
      renderWithQueryClient(<StudentAppointmentsView />);
      const started = within(await panel()).getByRole("article");
      expect(
        within(started).queryByRole("button", { name: /Randevuyu iptal et/ }),
      ).not.toBeInTheDocument();
    });
  });

  it("adds a kind's answer buttons through renderActions", async () => {
    renderWithQueryClient(
      <StudentAppointmentsView
        renderActions={(item) =>
          item.kind === AppointmentKind.OfficeHours ? (
            <button type="button">Ek işlem</button>
          ) : null
        }
      />,
    );
    await userEvent.click(await screen.findByRole("tab", { name: /Talepler/ }));
    expect(
      within(await panel()).getByRole("button", { name: "Ek işlem" }),
    ).toBeVisible();
  });

  it("confirms a request just sent and opens Talepler", async () => {
    const { container } = renderWithQueryClient(
      <StudentAppointmentsView sentTo="Prof. Dr. Ahmet Kaya" />,
    );
    expect(await screen.findByText("Randevu talebin gönderildi")).toBeVisible();
    expect(
      screen.getByText(
        "Prof. Dr. Ahmet Kaya yanıtladığında bildirim alacaksın.",
      ),
    ).toBeVisible();
    expect(
      container.querySelector('[data-tour="appointment-request-sent"]'),
    ).not.toBeNull();
    expect(
      await screen.findByRole("tab", { name: /Talepler/ }),
    ).toHaveAttribute("aria-selected", "true");
  });

  it("narrows everything with the filter and renders the toolbar", async () => {
    renderWithQueryClient(
      <StudentAppointmentsView
        filter={(item) => item.side === AppointmentSide.Mentee}
        toolbar={<p>Rol filtresi</p>}
      />,
    );
    expect(screen.getByText("Rol filtresi")).toBeVisible();
    expect(within(await panel()).getAllByRole("article")).toHaveLength(1);
  });

  it("moves between the tabs with the arrow keys", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    const upcoming = await screen.findByRole("tab", { name: /Yaklaşan/ });
    expect(upcoming).toHaveAttribute("tabindex", "0");
    upcoming.focus();
    await userEvent.keyboard("{ArrowRight}");
    const requests = screen.getByRole("tab", { name: /Talepler/ });
    expect(requests).toHaveAttribute("aria-selected", "true");
    expect(requests).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: /Geçmiş/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(upcoming).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{Home}");
    expect(upcoming).toHaveAttribute("aria-selected", "true");
  });

  it("explains the statuses under the list", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    expect(screen.getByText(/^Onay Bekliyor: henüz yanıt yok\./)).toBeVisible();
  });

  it("splits Talepler by who answers next, and lets the student take a request back", async () => {
    const pending = {
      ...alternative,
      id: "pending",
      status: AppointmentStatus.Pending,
      alternative: null,
      canWithdraw: true,
    };
    vi.mocked(getStudentAppointments).mockResolvedValue([alternative, pending]);
    vi.mocked(answerOfficeHoursAlternative)
      .mockReset()
      .mockResolvedValue({
        ...pending,
        status: AppointmentStatus.Withdrawn,
      });
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Talepler/ }));

    const mine = screen.getByRole("region", { name: "Yanıtını bekliyor" });
    expect(
      within(mine).getByRole("button", { name: "Önerilen saati kabul et" }),
    ).toBeVisible();
    const theirs = screen.getByRole("region", { name: "Yanıt bekleniyor" });
    expect(
      within(theirs).getByText(/^Office Hours · Per 12 Kas · /),
    ).toBeVisible();
    await userEvent.click(
      within(theirs).getByRole("button", { name: "Talebi geri çek" }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Talebini geri çekmek istiyor musun?",
    });
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Vazgeç" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(answerOfficeHoursAlternative).not.toHaveBeenCalled();

    await userEvent.click(
      within(theirs).getByRole("button", { name: "Talebi geri çek" }),
    );
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Talebi geri çek",
      }),
    );
    expect(answerOfficeHoursAlternative).toHaveBeenCalledWith(
      "pending",
      false,
      null,
    );
    expect(await screen.findByText("Talebin geri çekildi.")).toBeVisible();
  });

  it("lists a sent peer request at its held time and lets the student take it back", async () => {
    // Cmt 14 Kas 13:00 in Turkey, as in Figma 3.6.
    const sent = peerAppointment({
      id: "request-1",
      requestId: "request-1",
      status: AppointmentStatus.Pending,
      startsAt: "2026-11-14T10:00:00.000Z",
      endsAt: "2026-11-14T10:30:00.000Z",
      onlineUrl: null,
    });
    vi.mocked(getStudentAppointments).mockResolvedValue([sent]);
    vi.mocked(withdrawMentorRequest)
      .mockReset()
      .mockResolvedValue(
        // Only the call matters here; the screen reloads the list.
        {} as Awaited<ReturnType<typeof withdrawMentorRequest>>,
      );
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Talepler/ }));

    const theirs = screen.getByRole("region", { name: "Yanıt bekleniyor" });
    expect(
      within(theirs).getByText(
        "Mentorluk talebi · ilk görüşme önerisi Cmt 14 Kas · 13:00 · Kariyer ve Staj · çevrim içi",
      ),
    ).toBeVisible();
    expect(within(theirs).getByText("Onay Bekliyor")).toBeVisible();

    await userEvent.click(
      within(theirs).getByRole("button", { name: /^Talebi geri çek/ }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Talebi geri çekmek istiyor musun?",
    });
    expect(
      within(dialog).getByText(/Zeynep Demir artık yanıt veremez/),
    ).toBeVisible();
    vi.mocked(getStudentAppointments).mockResolvedValue([]);
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Talebi geri çek" }),
    );

    expect(withdrawMentorRequest).toHaveBeenCalledWith("request-1");
    expect(await screen.findByText("Henüz randevun yok")).toBeVisible();
  });

  it("says in Geçmiş which meetings were held", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await userEvent.click(await screen.findByRole("tab", { name: /Geçmiş/ }));
    expect(within(await panel()).getByText("Tamamlandı")).toBeVisible();
    expect(within(await panel()).getByText("İptal Edildi")).toBeVisible();
  });

  it("switches to the week and shows the picked session's detail", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));

    expect(
      screen.getByRole("heading", { name: "9 – 15 Kasım 2026" }),
    ).toBeVisible();
    const detail = screen.getByRole("region", {
      name: "CV ve yüksek lisans seçenekleri",
    });
    expect(within(detail).getByText(/^Önerilen: Cum 13 Kas · /)).toBeVisible();
    expect(
      within(detail).getByText(/^Talep ettiğin: Per 12 Kas · /),
    ).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: /M\. Yılmaz/ }));
    expect(
      screen.getByRole("region", { name: "Uluslararası Fırsatlar" }),
    ).toBeVisible();
  });

  it("shows how each picked session meets: the online link, or face to face at the mentor's place", async () => {
    vi.mocked(getStudentAppointments).mockResolvedValue([
      peerAppointment(),
      peerAppointment({
        id: "meeting-2",
        requestId: "request-2",
        category: PeerTopicCategory.International,
        counterpart: {
          userId: "student-3",
          fullName: "Mert Yılmaz",
          title: null,
          department: "Fizik",
        },
        startsAt: "2026-11-11T11:00:00.000Z",
        endsAt: "2026-11-11T11:30:00.000Z",
        onlineUrl: null,
      }),
      peerAppointment({
        id: "meeting-5",
        requestId: "request-5",
        category: PeerTopicCategory.CampusLife,
        counterpart: {
          userId: "student-4",
          fullName: "Ece Kara",
          title: null,
          department: "Kimya",
        },
        startsAt: "2026-11-13T11:00:00.000Z",
        endsAt: "2026-11-13T11:30:00.000Z",
        format: PeerMeetingFormat.InPerson,
        place: "Kütüphane, 2. kat",
        onlineUrl: null,
      }),
      peerAppointment({
        id: "meeting-6",
        requestId: "request-6",
        status: AppointmentStatus.Cancelled,
        category: PeerTopicCategory.AcademicDevelopment,
        counterpart: {
          userId: "student-5",
          fullName: "Can Arslan",
          title: null,
          department: "Matematik",
        },
        startsAt: "2026-11-10T11:00:00.000Z",
        endsAt: "2026-11-10T11:30:00.000Z",
        onlineUrl: null,
      }),
    ]);
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));

    await userEvent.click(screen.getByRole("button", { name: /M\. Yılmaz/ }));
    const soon = screen.getByRole("region", { name: "Uluslararası Fırsatlar" });
    expect(
      within(soon).getByText(
        "Çevrim içi · görüşme bağlantısı henüz eklenmedi; eklenince “Görüşmeye katıl” düğmesi çıkar",
      ),
    ).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: /Z\. Demir/ }));
    const online = screen.getByRole("region", { name: "Kariyer ve Staj" });
    expect(
      within(online).getByRole("link", { name: /görüşmeye katıl/i }),
    ).toHaveAttribute("href", "https://meet.google.com/abc-defg-hij");

    await userEvent.click(screen.getByRole("button", { name: /E\. Kara/ }));
    const inPerson = screen.getByRole("region", {
      name: "Üniversite ve Kampüs Yaşamı",
    });
    expect(
      within(inPerson).getByText("Yüz yüze · Kütüphane, 2. kat"),
    ).toBeVisible();
    expect(
      within(inPerson).queryByRole("link", { name: /görüşmeye katıl/i }),
    ).toBeNull();

    // A called-off online session promises no link.
    await userEvent.click(screen.getByRole("button", { name: /C\. Arslan/ }));
    expect(
      screen.queryByText(
        "Çevrim içi · görüşme bağlantısı henüz eklenmedi; eklenince “Görüşmeye katıl” düğmesi çıkar",
      ),
    ).toBeNull();
  });

  it("lets the peer mentor add the session's Meet link and either side give recording consent", async () => {
    vi.mocked(getStudentAppointments).mockResolvedValue([
      peerAppointment({
        side: AppointmentSide.Mentor,
        onlineUrl: null,
        recording: {
          changeable: true,
          withinHours: true,
          sharedRoom: false,
          mine: false,
          theirs: true,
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
        },
      }),
    ]);
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));

    await userEvent.click(screen.getByRole("button", { name: /Z\. Demir/ }));
    const detail = screen.getByRole("region", { name: "Kariyer ve Staj" });
    expect(
      within(detail).getByRole("textbox", { name: "Google Meet bağlantısı" }),
    ).toBeVisible();
    expect(
      within(detail).getByRole("switch", {
        name: "Bu görüşmenin kaydedilmesine onay veriyorum",
      }),
    ).toHaveAttribute("aria-checked", "false");
    expect(within(detail).getByText("Zeynep Demir onay verdi.")).toBeVisible();
  });

  it("shows no Meet link field to the student and no recording where the backend sends none", async () => {
    vi.mocked(getStudentAppointments).mockResolvedValue([peerAppointment()]);
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));

    await userEvent.click(screen.getByRole("button", { name: /Z\. Demir/ }));
    const detail = screen.getByRole("region", { name: "Kariyer ve Staj" });
    expect(within(detail).queryByRole("textbox")).toBeNull();
    expect(within(detail).queryByRole("switch")).toBeNull();
  });

  it("lists every offered time in the picked request's detail", async () => {
    vi.mocked(getStudentAppointments).mockResolvedValue([
      {
        ...alternative,
        alternatives: [
          {
            startsAt: "2026-11-13T07:30:00.000Z",
            endsAt: "2026-11-13T08:00:00.000Z",
          },
          {
            startsAt: "2026-11-16T08:00:00.000Z",
            endsAt: "2026-11-16T08:30:00.000Z",
          },
        ],
      },
    ]);
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));

    const detail = screen.getByRole("region", {
      name: "CV ve yüksek lisans seçenekleri",
    });
    expect(
      within(detail).getByText(/^Önerilen: Cum 13 Kas · .* – /),
    ).toBeVisible();
    expect(
      within(detail).getByText(/^Önerilen: Pzt 16 Kas · .* – /),
    ).toBeVisible();
    expect(
      within(detail).getAllByRole("button", { name: /önerisini kabul et$/ }),
    ).toHaveLength(2);
  });

  it("pages the calendar and goes back to today", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Gün" }));
    expect(
      screen.getByRole("heading", { name: "9 Kasım 2026, Pazartesi" }),
    ).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "Sonraki" }));
    expect(
      screen.getByRole("heading", { name: "10 Kasım 2026, Salı" }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Bugün" }));
    expect(
      screen.getByRole("heading", { name: "9 Kasım 2026, Pazartesi" }),
    ).toBeVisible();
  });

  it("lists a picked day of the month, with a request on the time offered", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Ay" }));
    expect(screen.getByRole("heading", { name: "Kasım özeti" })).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "12 Kas, 1 randevu" }),
    );
    const day = screen.getByRole("region", { name: "12 Kasım, Perşembe" });
    expect(within(day).getByText(/Z\. Demir/)).toBeVisible();

    await userEvent.click(
      screen.getByRole("button", { name: "13 Kas, 1 randevu" }),
    );
    const next = screen.getByRole("region", { name: "13 Kasım, Cuma" });
    expect(
      within(next).getByText("10:30 · CV ve yüksek lisans seçenekleri"),
    ).toBeVisible();
    expect(within(next).getByText("A. Kaya · Office Hours")).toBeVisible();
  });

  it("shows the day with the Şu an line while it is today", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Gün" }));
    expect(screen.getByText("Şu an: 12:00")).toBeInTheDocument();

    for (let step = 0; step < 4; step += 1) {
      await userEvent.click(screen.getByRole("button", { name: "Sonraki" }));
    }
    expect(
      screen.getByRole("heading", { name: "13 Kasım 2026, Cuma" }),
    ).toBeVisible();
    expect(screen.queryByText(/^Şu an/)).not.toBeInTheDocument();
    const block = screen.getByRole("button", {
      name: /^10:30 – 11:00 · Prof\. Dr\. Ahmet Kaya · Alternatif Saat Önerildi/,
    });
    expect(block).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("region", { name: "CV ve yüksek lisans seçenekleri" }),
    ).toBeVisible();
  });

  it("sums up what is in view and opens Talepler in the list", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));
    const summary = screen.getByRole("region", { name: "Haftanın özeti" });
    expect(summary).toHaveTextContent("1 yanıt bekleyen talep");
    await userEvent.click(
      within(summary).getByRole("button", { name: "Talepleri listede gör" }),
    );
    expect(screen.getByRole("tab", { name: /Talepler/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("opens the list on Yaklaşan when nothing in view waits", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Gün" }));
    const summary = screen.getByRole("region", { name: "Günün özeti" });
    await userEvent.click(
      within(summary).getByRole("button", { name: "Tümünü listede gör" }),
    );
    expect(screen.getByRole("tab", { name: /Yaklaşan/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("opens the month's picked day in the day view", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Ay" }));
    await userEvent.click(
      screen.getByRole("button", { name: "12 Kas, 1 randevu" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Günü aç" }));
    expect(
      screen.getByRole("heading", { name: "12 Kasım 2026, Perşembe" }),
    ).toBeVisible();
  });

  it("explains the colours beside the calendar's title", async () => {
    renderWithQueryClient(<StudentAppointmentsView />);
    await panel();
    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));
    const colours = screen.getByRole("list", { name: "Renkler" });
    expect(within(colours).getAllByRole("listitem")).toHaveLength(3);
  });

  it("offers a way to find a mentor when there are no appointments", async () => {
    vi.mocked(getStudentAppointments).mockResolvedValue([]);
    renderWithQueryClient(<StudentAppointmentsView />);
    expect(await screen.findByText("Henüz randevun yok")).toBeVisible();
    expect(screen.getByRole("link", { name: "Mentor bul" })).toHaveAttribute(
      "href",
      "/student/peer-mentoring",
    );
  });

  it("offers a retry when the list cannot load", async () => {
    vi.mocked(getStudentAppointments).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<StudentAppointmentsView />);
    expect(await screen.findByText("Randevular yüklenemedi.")).toBeVisible();
    vi.mocked(getStudentAppointments).mockResolvedValue([]);
    await userEvent.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(await screen.findByText("Henüz randevun yok")).toBeVisible();
  });

  describe("after a peer session", () => {
    // Sun 8 Nov, the day before the test's "now": the session has started and sits under Geçmiş.
    const past = {
      startsAt: "2026-11-08T08:00:00.000Z",
      endsAt: "2026-11-08T08:45:00.000Z",
    };
    const unmarked = {
      heldAt: null,
      noShowAt: null,
      rated: false,
      reportSent: false,
    };

    beforeEach(() => {
      vi.mocked(setMeetingHeld).mockReset();
      vi.mocked(setMeetingNoShow).mockReset();
      vi.mocked(postMeetingFeedback).mockReset();
    });

    async function pastCard() {
      renderWithQueryClient(<StudentAppointmentsView />);
      await userEvent.click(await screen.findByRole("tab", { name: /Geçmiş/ }));
      return within(await panel()).getByRole("article");
    }

    it("lets the mentor mark it held or a no-show, then reloads the list", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({
          ...past,
          side: AppointmentSide.Mentor,
          outcome: unmarked,
        }),
      ]);
      const card = await pastCard();

      expect(
        within(card).getByRole("button", {
          name: "Görüşme yapıldı, Zeynep Demir",
        }),
      ).toBeVisible();
      await userEvent.click(
        within(card).getByRole("button", { name: "Gelmedi, Zeynep Demir" }),
      );

      expect(setMeetingNoShow).toHaveBeenCalledWith("meeting-1", true);
      expect(setMeetingHeld).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(getStudentAppointments).toHaveBeenCalledTimes(2),
      );
    });

    it("keeps the held mark without an undo once the session's report is sent", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({
          ...past,
          side: AppointmentSide.Mentor,
          outcome: {
            ...unmarked,
            heldAt: "2026-11-08T09:00:00.000Z",
            reportSent: true,
          },
        }),
      ]);
      const card = await pastCard();

      expect(
        within(card).getByText("Yapıldı olarak işaretlendi"),
      ).toBeVisible();
      expect(
        within(card).queryByRole("button", { name: /Geri al/ }),
      ).not.toBeInTheDocument();
    });

    it("shows what the mentor marked and undoes that one", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({
          ...past,
          side: AppointmentSide.Mentor,
          outcome: { ...unmarked, noShowAt: "2026-11-08T09:00:00.000Z" },
        }),
      ]);
      const card = await pastCard();

      expect(
        within(card).getByText("Gelmedi olarak işaretlendi"),
      ).toBeVisible();
      expect(
        within(card).queryByRole("button", { name: /Görüşme yapıldı/ }),
      ).not.toBeInTheDocument();
      await userEvent.click(
        within(card).getByRole("button", { name: "Geri al, Zeynep Demir" }),
      );

      expect(setMeetingNoShow).toHaveBeenCalledWith("meeting-1", false);
      expect(setMeetingHeld).not.toHaveBeenCalled();
    });

    it("says why an undo was refused when the report went out from another tab", async () => {
      const refused =
        'Görüşmenin raporu gönderildi, bu yüzden "Görüşme yapıldı" geri alınamaz.';
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({
          ...past,
          side: AppointmentSide.Mentor,
          outcome: { ...unmarked, heldAt: "2026-11-08T09:00:00.000Z" },
        }),
      ]);
      vi.mocked(setMeetingHeld).mockRejectedValue(
        new ClientApiError(refused, 409),
      );
      const card = await pastCard();

      await userEvent.click(
        within(card).getByRole("button", { name: "Geri al, Zeynep Demir" }),
      );

      expect(setMeetingHeld).toHaveBeenCalledWith("meeting-1", false);
      expect(await screen.findByText(refused)).toBeVisible();
      await waitFor(() =>
        expect(getStudentAppointments).toHaveBeenCalledTimes(2),
      );
    });

    it("says why a mark was refused, or that the session was marked another way meanwhile", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({
          ...past,
          side: AppointmentSide.Mentor,
          outcome: unmarked,
        }),
      ]);
      vi.mocked(setMeetingNoShow).mockRejectedValue(
        new ClientApiError(
          'Öğrenci bu görüşmeyi değerlendirdi, bu yüzden "Gelmedi" olarak işaretlenemez.',
          409,
        ),
      );
      vi.mocked(setMeetingHeld).mockRejectedValue(new ClientApiError("", 409));
      const card = await pastCard();

      await userEvent.click(
        within(card).getByRole("button", { name: "Gelmedi, Zeynep Demir" }),
      );
      expect(
        await screen.findByText(
          'Öğrenci bu görüşmeyi değerlendirdi, bu yüzden "Gelmedi" olarak işaretlenemez.',
        ),
      ).toBeVisible();

      await userEvent.click(
        within(card).getByRole("button", {
          name: "Görüşme yapıldı, Zeynep Demir",
        }),
      );
      expect(
        await screen.findByText(
          "Bu görüşme az önce başka bir şekilde işaretlendi. Güncel hâlini gösteriyoruz.",
        ),
      ).toBeVisible();
    });

    it("lets the mentee rate it once, with stars and the benefits they pick", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({ ...past, outcome: unmarked }),
      ]);
      vi.mocked(postMeetingFeedback).mockResolvedValue({
        id: "feedback-1",
        meetingId: "meeting-1",
        authorId: "student-1",
        ratings: [4],
        benefits: ["Motivasyonum arttı"],
        createdAt: "2026-11-09T09:00:00.000Z",
      });
      const card = await pastCard();

      await userEvent.click(
        within(card).getByRole("button", {
          name: "Görüşmeyi değerlendir, Zeynep Demir",
        }),
      );
      const dialog = screen.getByRole("dialog", {
        name: "Görüşmeyi değerlendir",
      });
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Gönder" }),
      );
      expect(
        within(dialog).getByText("Göndermeden önce 1–5 arasında bir puan seç."),
      ).toBeVisible();
      expect(postMeetingFeedback).not.toHaveBeenCalled();

      await userEvent.click(
        within(dialog).getByRole("radio", { name: "4 yıldız" }),
      );
      await userEvent.click(
        within(dialog).getByRole("checkbox", { name: "Motivasyonum arttı" }),
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Gönder" }),
      );

      expect(postMeetingFeedback).toHaveBeenCalledWith("meeting-1", {
        ratings: [4],
        benefits: ["Motivasyonum arttı"],
      });
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      expect(getStudentAppointments).toHaveBeenCalledTimes(2);
    });

    it("shows a rated session as rated, with no second rating", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({ ...past, outcome: { ...unmarked, rated: true } }),
      ]);
      const card = await pastCard();

      expect(within(card).getByText("Değerlendirildi")).toBeVisible();
      expect(
        within(card).queryByRole("button", { name: /değerlendir/ }),
      ).not.toBeInTheDocument();
    });

    it("offers no rating on a no-show and no buttons before the start", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({
          ...past,
          outcome: { ...unmarked, noShowAt: "2026-11-08T09:00:00.000Z" },
        }),
        peerAppointment({
          id: "meeting-2",
          side: AppointmentSide.Mentor,
          startsAt: "2026-11-10T08:00:00.000Z",
          endsAt: "2026-11-10T08:45:00.000Z",
          outcome: unmarked,
        }),
      ]);
      renderWithQueryClient(<StudentAppointmentsView />);

      const upcoming = within(await panel()).getByRole("article");
      expect(
        within(upcoming).queryByRole("button", { name: /Görüşme yapıldı/ }),
      ).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("tab", { name: /Geçmiş/ }));
      const noShow = within(await panel()).getByRole("article");
      expect(
        within(noShow).queryByRole("button", { name: /değerlendir/ }),
      ).not.toBeInTheDocument();
      expect(
        within(noShow).getByText(/“Gelmedi” olarak işaretledi/),
      ).toBeVisible();
    });

    async function openRating() {
      const card = await pastCard();
      await userEvent.click(
        within(card).getByRole("button", {
          name: "Görüşmeyi değerlendir, Zeynep Demir",
        }),
      );
      return screen.getByRole("dialog", { name: "Görüşmeyi değerlendir" });
    }

    async function sendFiveStars(dialog: HTMLElement) {
      await userEvent.click(
        within(dialog).getByRole("radio", { name: "5 yıldız" }),
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Gönder" }),
      );
    }

    it("tells the mentee who sees their rating", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({ ...past, outcome: unmarked }),
      ]);

      const dialog = await openRating();

      expect(
        within(dialog).getByText(
          /yalnızca programın koordinatörleri ve yöneticiler.*Mentoruna gösterilmez/,
        ),
      ).toBeVisible();
    });

    it("keeps the rating form open while it sends", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({ ...past, outcome: unmarked }),
      ]);
      vi.mocked(postMeetingFeedback).mockReturnValue(new Promise(() => {}));

      const dialog = await openRating();
      await sendFiveStars(dialog);
      const cancel = within(dialog).getByRole("button", { name: "Vazgeç" });
      expect(cancel).toBeDisabled();
      await userEvent.click(cancel);

      expect(screen.getByRole("dialog")).toBeVisible();
    });

    it("says so when the session was rated already", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({ ...past, outcome: unmarked }),
      ]);
      vi.mocked(postMeetingFeedback).mockRejectedValue(
        new ClientApiError("Feedback already submitted.", 409),
      );

      await sendFiveStars(await openRating());

      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      await waitFor(() =>
        expect(
          useToastStore.getState().toasts.map((toast) => toast.message),
        ).toContain("Bu görüşmeyi zaten değerlendirmişsin."),
      );
    });

    it("tells the mentee about a no-show even when they rated before the mark", async () => {
      vi.mocked(getStudentAppointments).mockResolvedValue([
        peerAppointment({
          ...past,
          outcome: {
            ...unmarked,
            rated: true,
            noShowAt: "2026-11-08T09:00:00.000Z",
          },
        }),
      ]);

      const card = await pastCard();

      expect(
        within(card).getByText(/“Gelmedi” olarak işaretledi/),
      ).toBeVisible();
      expect(
        within(card).queryByText("Değerlendirildi"),
      ).not.toBeInTheDocument();
    });
  });
});
