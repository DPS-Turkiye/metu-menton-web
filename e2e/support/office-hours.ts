import { expect, type Page } from "@playwright/test";

import { asPerson } from "./backend";
import { getNextWednesday, toTurkishDate, toTurkishTime } from "./time";

export const UUID_REGEX = /^[0-9a-f-]{36}$/;

export type TimeRange = { startsAt: string; endsAt: string };

const WEEK_DAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

/**
 * The academician signed in on `page` listed, with 30-minute slots from 09:00 to 17:00 every day, so any day of a
 * run finds slots.
 */
export async function openOfficeHours(page: Page) {
  await asPerson(page, "PUT", "/api/office-hours/me/profile", {
    listed: true,
    defaultPlace: "MM-206",
    onlineLink: null,
    contactEmail: null,
  });
  await asPerson(page, "PUT", "/api/office-hours/me/availability", {
    rules: WEEK_DAYS.map((dayOfWeek) => ({
      dayOfWeek,
      startTime: "09:00",
      endTime: "17:00",
      slotMinutes: 30,
    })),
    exceptions: [],
    studentCapacity: null,
    defaultMeetingDurationMinutes: 30,
    meetingBufferMinutes: 0,
  });
}

/**
 * A request the student signed in on `page` sends for next Wednesday's first free time from 10:00, as the
 * precondition of a journey. Slots other requests hold are not offered, so each journey gets a time of its own.
 */
export async function requestNextWednesday(
  page: Page,
  academicianId: string,
  topic: string,
): Promise<TimeRange & { id: string }> {
  const slots = await asPerson<TimeRange[]>(
    page,
    "GET",
    `/api/office-hours/me/academicians/${academicianId}/slots`,
  );
  const day = getNextWednesday();
  const slot = slots.find(
    (one) =>
      toTurkishDate(one.startsAt) === day &&
      toTurkishTime(one.startsAt) >= "10:00",
  );
  expect(slot, `a free time on ${day} from 10:00`).toBeDefined();
  const startsAt = slot?.startsAt ?? "";
  const sent = await asPerson<{ id: string }>(
    page,
    "POST",
    "/api/office-hours/me/requests",
    {
      academicianId,
      startsAt: new Date(startsAt).toISOString(),
      title: topic,
      description: "Uçtan uca test.",
    },
  );
  expect(sent.id).toMatch(UUID_REGEX);
  return { id: sent.id, startsAt, endsAt: slot?.endsAt ?? "" };
}

/** The student's row for a topic on one tab of Randevularım. */
export async function findStudentAppointment(
  page: Page,
  tab: "Yaklaşan" | "Talepler" | "Geçmiş",
  topic: string,
) {
  await page.goto("/student/appointments");
  await page.getByRole("tab", { name: new RegExp(`^${tab}`) }).click();
  return page
    .getByRole("tabpanel")
    .getByRole("listitem")
    .filter({ hasText: topic });
}
