/** How many past reports "Geçmiş raporlar" lists before "Tümünü göster". */
export const SENT_DAILY_REPORTS_SHOWN = 5;

/** The first few, or all once the mentor asked for them; the open day stays listed either way. */
export function shownSentDays<T extends { date: string }>(
  all: readonly T[],
  expanded: boolean,
  openDay: string,
  limit = SENT_DAILY_REPORTS_SHOWN,
): T[] {
  if (expanded || all.length <= limit) return [...all];
  const first = all.slice(0, limit);
  const open = all.find((item) => item.date === openDay);
  if (!open || first.includes(open)) return first;
  return [...first, open];
}
