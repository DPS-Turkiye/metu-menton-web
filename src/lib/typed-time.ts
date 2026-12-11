const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_DIGITS = 4;
const LAST_HOUR = 23;

/**
 * What a 24-hour time field shows while it is typed: digits only, with the colon put in for the reader. "1000" reads
 * "10:00"; "930" reads "9:30", since 93 is no hour. Four digits always keep a two-digit hour, so "2400" stays "24:00"
 * (no time) instead of losing a digit and reading 2:40. A colon the user types keeps its place: "1:30" reads 1:30.
 */
export function maskTypedTime(text: string): string {
  const colon = text.indexOf(":");
  if (colon !== -1) {
    const minute = text.slice(colon + 1).replace(/\D/g, "");
    // A typed colon splits the hour ("1:30" stays 1:30). Three digits after it mean typing went on past the
    // colon this mask put in, so the digits are read again from the start.
    if (minute.length <= 2) {
      const hour = text.slice(0, colon).replace(/\D/g, "").slice(0, 2);
      return `${hour}:${minute}`;
    }
  }
  const digits = text.replace(/\D/g, "").slice(0, MAX_DIGITS);
  if (digits.length <= 2) return digits;
  const hourDigits =
    digits.length === MAX_DIGITS || Number(digits.slice(0, 2)) <= LAST_HOUR
      ? 2
      : 1;
  return `${digits.slice(0, hourDigits)}:${digits.slice(hourDigits, hourDigits + 2)}`;
}

/** The "HH:mm" a typed time stands for ("9" → "09:00", "9:30" → "09:30"), or null while unfinished or out of range. */
export function typedTime(text: string): string | null {
  const match = /^(\d{1,2})(?::(\d{2}))?$/.exec(text.trim());
  if (!match) return null;
  const [, hour = "", minute = "00"] = match;
  const time = `${hour.padStart(2, "0")}:${minute}`;
  return HH_MM.test(time) ? time : null;
}
