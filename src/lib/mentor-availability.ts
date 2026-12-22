import { clientText } from "@/i18n/client-texts";
import {
  WEEKDAY_ORDER,
  type MentorAvailabilityException,
  type MentorAvailabilitySettings,
  type UpdateMentorAvailabilitySettingsPayload,
  type Weekday,
} from "@/interfaces/mentor";
import { formatDateRange } from "@/lib/format";
import { calendarDay, minutesOfDay } from "@/lib/utils";

/** The weekly-availability weekday a local date falls on (getDay() counts from Sunday, the week from Monday). */
export function weekdayOf(date: Date): Weekday {
  const weekday = WEEKDAY_ORDER[(date.getDay() + 6) % 7];
  if (weekday === undefined) throw new Error("A date always has a weekday");
  return weekday;
}

/** One weekly time range as the editor holds it; `key` is stable across edits. */
export type AvailabilityRange = {
  key: string;
  dayOfWeek: Weekday;
  startTime: string;
  endTime: string;
};

export type AvailabilityNumberField =
  "menteeCapacity" | "defaultMeetingDurationMinutes" | "meetingBufferMinutes";

/** Numbers stay strings while typed, so an emptied field isn't silently sent as 0. */
export type AvailabilityDraft = {
  ranges: AvailabilityRange[];
  exceptions: MentorAvailabilityException[];
} & Record<AvailabilityNumberField, string>;

export type ExceptionInput = {
  startsOn: string;
  endsOn: string;
  reason: string;
};

export const EMPTY_EXCEPTION_INPUT: ExceptionInput = {
  startsOn: "",
  endsOn: "",
  reason: "",
};

export const DEFAULT_RANGE = { startTime: "09:00", endTime: "17:00" };

export type NumberFieldBounds = { min: number; max: number; step: number };

/** Bounds match UpdateMentorAvailabilitySettingsRequest on the backend. */
export const AVAILABILITY_NUMBER_FIELDS: ({
  field: AvailabilityNumberField;
  inMinutes?: boolean;
} & NumberFieldBounds)[] = [
  { field: "menteeCapacity", min: 1, max: 50, step: 1 },
  {
    field: "defaultMeetingDurationMinutes",
    inMinutes: true,
    min: 15,
    max: 480,
    step: 15,
  },
  {
    field: "meetingBufferMinutes",
    inMinutes: true,
    min: 0,
    max: 240,
    step: 5,
  },
];

/** The backend sends "09:00:00"; time inputs and labels use "09:00". */
export function toTimeInput(value: string) {
  return value.slice(0, 5);
}

export function toAvailabilityDraft(
  settings: MentorAvailabilitySettings,
): AvailabilityDraft {
  return {
    ranges: settings.rules.map((rule) => ({
      key: rule.id,
      dayOfWeek: rule.dayOfWeek,
      startTime: toTimeInput(rule.startTime),
      endTime: toTimeInput(rule.endTime),
    })),
    exceptions: settings.exceptions.map(({ startsOn, endsOn, reason }) => ({
      startsOn,
      endsOn,
      reason,
    })),
    menteeCapacity:
      settings.menteeCapacity == null ? "" : String(settings.menteeCapacity),
    defaultMeetingDurationMinutes: String(
      settings.defaultMeetingDurationMinutes,
    ),
    meetingBufferMinutes: String(settings.meetingBufferMinutes),
  };
}

export function rangesForDay(draft: AvailabilityDraft, day: Weekday) {
  return draft.ranges
    .filter((range) => range.dayOfWeek === day)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
}

function addHour(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  if (hours === undefined || minutes === undefined || hours >= 23)
    return "23:59";
  return `${String(hours + 1).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** A new range starts where the day's last one ends, an hour long. */
export function nextRangeAfter(ranges: AvailabilityRange[]) {
  const last = ranges.at(-1);
  if (!last) return DEFAULT_RANGE;
  return { startTime: last.endTime, endTime: addHour(last.endTime) };
}

function wholeNumberBetween(value: string, min: number, max: number) {
  if (!/^\d+$/.test(value.trim())) return false;
  const number = Number(value);
  return number >= min && number <= max;
}

/** The value one step up or down, kept within bounds; an empty field starts at the minimum. */
export function stepNumberValue(
  value: string,
  { min, max, step }: NumberFieldBounds,
  direction: 1 | -1,
) {
  if (!/^\d+$/.test(value.trim())) return String(min);
  return String(Math.min(max, Math.max(min, Number(value) + direction * step)));
}

/**
 * The first thing the backend would refuse, in the words the mentor sees, or null.
 * An empty capacity means "keep the saved one" to the backend, so once a capacity
 * is saved, emptying the field is refused rather than reported as a save.
 */
export function availabilityDraftError(
  draft: AvailabilityDraft,
  {
    capacityRequired = false,
    fields,
  }: {
    capacityRequired?: boolean;
    /** The number fields the owner edits; the rest are not checked. Default: all. */
    fields?: readonly AvailabilityNumberField[];
  } = {},
) {
  const checks = (field: AvailabilityNumberField) =>
    !fields || fields.includes(field);
  for (const day of WEEKDAY_ORDER) {
    const ranges = rangesForDay(draft, day);
    const dayLabel = clientText(`availability.weekday.${day}`);
    for (const [index, range] of ranges.entries()) {
      if (
        !range.startTime ||
        !range.endTime ||
        range.endTime <= range.startTime
      ) {
        return clientText("availability.endBeforeStart", { day: dayLabel });
      }
      const next = ranges[index + 1];
      if (next && next.startTime < range.endTime) {
        return clientText("availability.overlap", { day: dayLabel });
      }
    }
  }
  if (draft.ranges.length > 21) {
    return clientText("availability.tooManyRanges");
  }
  if (
    checks("menteeCapacity") &&
    (capacityRequired || draft.menteeCapacity.trim()) &&
    !wholeNumberBetween(draft.menteeCapacity, 1, 50)
  ) {
    return clientText("availability.capacity");
  }
  if (
    checks("defaultMeetingDurationMinutes") &&
    !wholeNumberBetween(draft.defaultMeetingDurationMinutes, 15, 480)
  ) {
    return clientText("availability.duration");
  }
  const duration = Number(draft.defaultMeetingDurationMinutes);
  // Such a range would be saved but offer no session at all.
  const short = draft.ranges.find(
    (range) =>
      minutesOfDay(range.endTime) - minutesOfDay(range.startTime) < duration,
  );
  if (short) {
    return clientText("availability.rangeTooShort", {
      day: clientText(`availability.weekday.${short.dayOfWeek}`),
    });
  }
  if (
    checks("meetingBufferMinutes") &&
    !wholeNumberBetween(draft.meetingBufferMinutes, 0, 240)
  ) {
    return clientText("availability.buffer");
  }
  if (draft.exceptions.length > 30) {
    return clientText("availability.tooManyDates");
  }
  return null;
}

/** Why a new unavailable date range can't be added, or null. */
export function exceptionError(
  exception: MentorAvailabilityException,
  existing: MentorAvailabilityException[],
) {
  if (!exception.startsOn) return clientText("availability.pickStart");
  if (exception.endsOn < exception.startsOn) {
    return clientText("availability.endBeforeStartDate");
  }
  if (
    existing.some(
      (item) =>
        item.startsOn === exception.startsOn &&
        item.endsOn === exception.endsOn,
    )
  ) {
    return clientText("availability.duplicateDates");
  }
  return null;
}

/** "21–25 Eylül · İzin", "3 Ekim", "30 Eylül – 2 Ekim"; the year only when it isn't this year. */
export function exceptionLabel(
  exception: MentorAvailabilityException,
  locale: string,
  now = new Date(),
) {
  const start = calendarDay(exception.startsOn);
  const end = calendarDay(exception.endsOn);
  const range = formatDateRange(
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "long",
      year: end.getFullYear() === now.getFullYear() ? undefined : "numeric",
    }),
    start,
    end,
  );
  return exception.reason ? `${range} · ${exception.reason}` : range;
}

/** Unavailable ranges that touch any day from `first` to `last` (local midnights). */
export function exceptionsInRange(
  exceptions: MentorAvailabilityException[],
  first: Date,
  last: Date,
) {
  return exceptions.filter(
    (exception) =>
      calendarDay(exception.startsOn) <= last &&
      calendarDay(exception.endsOn) >= first,
  );
}

export function toAvailabilityPayload(
  draft: AvailabilityDraft,
): UpdateMentorAvailabilitySettingsPayload {
  const duration = Number(draft.defaultMeetingDurationMinutes);
  return {
    // The editor shows one session length for all the hours, so saved ranges follow it too.
    rules: draft.ranges.map(({ dayOfWeek, startTime, endTime }) => ({
      dayOfWeek,
      startTime,
      endTime,
      slotMinutes: duration,
    })),
    exceptions: draft.exceptions,
    menteeCapacity: draft.menteeCapacity.trim()
      ? Number(draft.menteeCapacity)
      : null,
    defaultMeetingDurationMinutes: duration,
    meetingBufferMinutes: Number(draft.meetingBufferMinutes),
  };
}
