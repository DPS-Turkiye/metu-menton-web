/** Why the Görüşmeler list can't load the chosen days; each has its own message. */
export enum DayRangeProblem {
  Missing = "MISSING",
  EndBeforeStart = "END_BEFORE_START",
  TooLong = "TOO_LONG",
}
