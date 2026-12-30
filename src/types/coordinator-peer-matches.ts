/** The two views of the coordinator's Mentorluklarım. */
export enum CoordinatorMentorshipsTab {
  PeerMatches = "PEER_MATCHES",
  Mentorships = "MENTORSHIPS",
}

/** Which peer matches the list shows. */
export enum PeerMatchFilter {
  All = "ALL",
  Ongoing = "ONGOING",
  Ended = "ENDED",
}

/** What a peer match's row says about its sessions. */
export enum PeerMatchSessionKind {
  /** A session is planned; the row shows the soonest. */
  Next = "NEXT",
  /** Nothing ahead; the row shows the newest session and its state. */
  Last = "LAST",
  /** No session has been booked yet. */
  None = "NONE",
}

/** What "Yeni eşleşme" warns about before pairing. The coordinator may confirm all but Full, which rules the pair out. */
export enum HandMatchWarning {
  /** The mentor has as many mentees as they take. */
  Full = "FULL",
  /** The mentor takes no new requests now. */
  Paused = "PAUSED",
  /** The mentor does not list the chosen category. */
  CategoryNotListed = "CATEGORY_NOT_LISTED",
}
