"use client";

import { useMutation } from "@tanstack/react-query";

import { MailUnsubscribeState } from "@/interfaces/mail-unsubscribe";
import { ClientApiError } from "@/lib/client/api";
import { unsubscribeFromEmail } from "@/lib/client/mail-unsubscribe";
import { unsubscribeToken } from "@/lib/mail-unsubscribe";

const BAD_REQUEST = 400;

/**
 * The page behind the unsubscribe link in a mail. Opening it changes nothing (mail scanners open links); only the
 * button turns e-mail off.
 */
export function useMailUnsubscribe(link: string | null) {
  const token = unsubscribeToken(link);
  const unsubscribe = useMutation({ mutationFn: unsubscribeFromEmail });

  let state = MailUnsubscribeState.Ready;
  if (token === null) {
    state = MailUnsubscribeState.Invalid;
  } else if (unsubscribe.isPending) {
    state = MailUnsubscribeState.Sending;
  } else if (unsubscribe.isSuccess) {
    state = MailUnsubscribeState.Done;
  } else if (unsubscribe.error) {
    state =
      unsubscribe.error instanceof ClientApiError &&
      unsubscribe.error.status === BAD_REQUEST
        ? MailUnsubscribeState.Invalid
        : MailUnsubscribeState.Failed;
  }

  return {
    state,
    confirm: () => {
      if (token !== null) unsubscribe.mutate(token);
    },
  };
}
