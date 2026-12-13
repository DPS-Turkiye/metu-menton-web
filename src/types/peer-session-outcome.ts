/** What the mentor said about a past peer session. */
export enum PeerSessionOutcome {
  Unmarked = "UNMARKED",
  Held = "HELD",
  NoShow = "NO_SHOW",
}

/** The mentor's answer on a past peer session: mark it held, mark it a no-show, or take back either. */
export enum PeerSessionMark {
  Held = "HELD",
  NoShow = "NO_SHOW",
  Undo = "UNDO",
}
