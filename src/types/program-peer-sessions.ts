/** Why the Görüşmeler list can't load the chosen days; each has its own message. */
export enum DayRangeProblem {
  Missing = "MISSING",
  EndBeforeStart = "END_BEFORE_START",
  TooLong = "TOO_LONG",
}

/** A semester Görüşmeler can show whole: the program and its first and last day. */
export type PeerSessionsSemester = {
  id: string;
  name: string;
  from: string;
  to: string;
};
