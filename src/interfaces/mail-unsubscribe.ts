/** Where the unsubscribe page is: the link it was opened from decides the first, the button the rest. */
export enum MailUnsubscribeState {
  Ready = "ready",
  Sending = "sending",
  Done = "done",
  Invalid = "invalid",
  Failed = "failed",
}
