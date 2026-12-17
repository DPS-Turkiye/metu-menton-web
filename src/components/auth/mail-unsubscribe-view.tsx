// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { useMailUnsubscribe } from "@/hooks/use-mail-unsubscribe";
import { MailUnsubscribeState } from "@/interfaces/mail-unsubscribe";

export function MailUnsubscribeView({ token }: { token: string | null }) {
  const t = useTranslations("mailUnsubscribe");
  const { state, confirm } = useMailUnsubscribe(token);
  const waiting =
    state === MailUnsubscribeState.Ready ||
    state === MailUnsubscribeState.Sending ||
    state === MailUnsubscribeState.Failed;
  const message = useRef<HTMLParagraphElement>(null);

  // The button is gone once the answer is in; focus moves to the answer instead of falling back to the page.
  useEffect(() => {
    if (!waiting && document.activeElement === document.body) {
      message.current?.focus();
    }
  }, [waiting]);

  return (
    <AuthShell>
      <div className="flex flex-col gap-4 py-8 text-center">
        <h1 className="text-2xl font-bold leading-9 text-[#111827]">
          {t("title")}
        </h1>
        <p
          ref={message}
          role="status"
          tabIndex={-1}
          className="text-sm leading-6 text-[#374151] outline-none"
        >
          {t(`message.${state}`)}
        </p>
        {waiting ? (
          <button
            type="button"
            onClick={confirm}
            disabled={state === MailUnsubscribeState.Sending}
            className="mx-auto rounded-lg bg-[#e5701d] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#cc6118] disabled:opacity-60"
          >
            {state === MailUnsubscribeState.Sending
              ? t("sending")
              : t("confirm")}
          </button>
        ) : null}
        <p className="text-xs leading-5 text-[#6b7280]">{t("settingsHint")}</p>
      </div>
    </AuthShell>
  );
}
