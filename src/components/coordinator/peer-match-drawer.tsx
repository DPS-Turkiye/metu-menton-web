"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { Avatar, StatusChip } from "@/components/admin/admin-ui";
import { PeerSessionStateChip } from "@/components/coordinator/peer-session-state-chip";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import {
  usePeerMatchEnd,
  type PeerMatchEnd,
} from "@/hooks/use-peer-hand-match";
import type { CoordinatorPeerMatch } from "@/interfaces/coordinator-peer-match";
import { HAND_MATCH_NOTE_MAX } from "@/lib/coordinator-peer-matches";
import { formatDateTime, formatShortDate, initials } from "@/lib/utils";

/** One peer match: the pair, what they were matched on, and every session booked on it in Istanbul time. */
export function PeerMatchDrawer({
  match,
  onClose,
}: {
  match: CoordinatorPeerMatch;
  onClose: () => void;
}) {
  const t = useTranslations("coordinatorPeerMatches");
  const tSessions = useTranslations("programReport.peerSessions");
  const tTopic = useTranslations("peerTopics");
  const locale = useLocale();
  const closeRef = useRef<HTMLButtonElement>(null);
  const end = usePeerMatchEnd(match);
  /** Escape or the backdrop first leaves an open end confirmation, and does nothing while the end is on its way. */
  const dismiss = () => {
    if (end.isEnding) return;
    if (end.confirming) end.cancel();
    else onClose();
  };
  const dismissRef = useRef(dismiss);
  useEffect(() => {
    dismissRef.current = dismiss;
  });

  // Keyboard users land in the dialog and go back to the row's button when it closes.
  useEffect(() => {
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeRef.current?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#22262b]/20">
      <button
        type="button"
        aria-label={t("drawer.close")}
        onClick={dismiss}
        className="absolute inset-0 cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("drawer.label")}
        className="relative m-3 flex w-full max-w-[560px] flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_24px_60px_rgba(33,38,43,0.18)]"
      >
        <header className="flex items-start gap-3 px-7 pt-7">
          <span className="flex -space-x-1.5">
            <Avatar
              personId={match.mentor.id}
              initials={initials(match.mentor.name)}
              tone="blue"
              size="lg"
            />
            <Avatar
              personId={match.mentee.id}
              initials={initials(match.mentee.name)}
              size="lg"
            />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-semibold text-[#22262b]">
              {match.mentor.name} ↔ {match.mentee.name}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#858c96]">
              <span>{match.programName}</span>
              {match.ended ? (
                <StatusChip tone="neutral">{t("ended")}</StatusChip>
              ) : null}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            disabled={end.isEnding}
            onClick={onClose}
            aria-label={t("drawer.close")}
            className="grid size-9 place-items-center rounded-full text-[#676e78] hover:bg-[#f4f5f7]"
          >
            <X aria-hidden className="size-4" />
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-7 py-6">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13px]">
            <Fact label={tSessions("mentor")}>{match.mentor.name}</Fact>
            <Fact label={tSessions("mentee")}>{match.mentee.name}</Fact>
            <Fact label={tSessions("category")}>
              {match.category ? tTopic(match.category) : "—"}
            </Fact>
            <Fact label={tSessions("format")}>
              {match.format ? tSessions(`formats.${match.format}`) : "—"}
            </Fact>
            <Fact label={t("drawer.matchedAt")}>
              {match.matchedAt ? formatShortDate(match.matchedAt, locale) : "—"}
            </Fact>
            <Fact label={t("drawer.matchedBy")}>
              {match.matchedByCoordinator
                ? t("drawer.matchedByCoordinator")
                : t("drawer.matchedByStudents")}
            </Fact>
            {match.proposedAt ? (
              <Fact label={t("drawer.proposedAt")}>
                {t("drawer.proposedAtValue", {
                  when: formatDateTime(match.proposedAt, locale),
                })}
              </Fact>
            ) : null}
            {match.ended && match.endedAt ? (
              <Fact label={t("ended")}>
                {t("endedOn", {
                  date: formatShortDate(match.endedAt, locale),
                })}
              </Fact>
            ) : null}
          </dl>

          <section className="space-y-3">
            <h3 className="text-[14px] font-semibold text-[#22262b]">
              {t("drawer.sessions")}{" "}
              <span className="font-normal text-[#aeb4bc]">
                {match.sessions.length}
              </span>
            </h3>
            {match.sessions.length === 0 ? (
              <p className="text-[13px] text-[#676e78]">
                {t("drawer.noSessions")}
              </p>
            ) : (
              <ul className="divide-y divide-[#f0f2f4] rounded-[18px] border border-[#eef0f2]">
                {match.sessions.map((session) => (
                  <li
                    key={session.meetingId}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                  >
                    <span className="text-[#22262b]">
                      {formatDateTime(session.scheduledAt, locale)}
                      <span className="ml-2 text-[#858c96]">
                        {tSessions("minutes", {
                          count: session.durationMinutes,
                        })}
                      </span>
                    </span>
                    <PeerSessionStateChip state={session.state} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <EndMatch end={end} onEnded={() => closeRef.current?.focus()} />
        </div>
      </section>
    </div>
  );
}

/** "Eşleşmeyi sonlandır": the coordinator ends a match of their program, with an optional reason both students see. */
function EndMatch({
  end,
  onEnded,
}: {
  end: PeerMatchEnd;
  onEnded: () => void;
}) {
  const t = useTranslations("coordinatorPeerMatches.end");
  const reasonHintId = useId();
  const actionRef = useRef<HTMLButtonElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const before = useRef({ confirming: false, canEnd: end.canEnd });

  // Focus follows the confirmation: into its reason when it opens, back to its button when it is left, and to the
  // drawer's close button once the refreshed list says the match ended.
  useEffect(() => {
    const was = before.current;
    if (end.confirming && !was.confirming) reasonRef.current?.focus();
    else if (!end.canEnd && was.canEnd) onEnded();
    else if (!end.confirming && was.confirming) actionRef.current?.focus();
    before.current = { confirming: end.confirming, canEnd: end.canEnd };
  });

  if (!end.canEnd) return null;
  if (!end.confirming) {
    return (
      <Button
        ref={actionRef}
        size={ButtonSize.Small}
        variant={ButtonVariant.Ghost}
        onClick={end.ask}
      >
        {t("action")}
      </Button>
    );
  }
  return (
    <section
      aria-label={t("action")}
      className="space-y-3 rounded-[18px] border border-[#eef0f2] p-4"
    >
      <p className="text-[13px] text-[#22262b]">{t("body")}</p>
      <label className="block text-[12.5px] text-[#676e78]">
        {t("reason")}
        <textarea
          ref={reasonRef}
          value={end.reason}
          rows={2}
          disabled={end.isEnding}
          aria-invalid={end.reasonTooLong}
          aria-describedby={end.reasonTooLong ? reasonHintId : undefined}
          onChange={(event) => end.setReason(event.target.value)}
          className="mt-1 w-full rounded-xl border border-[#e9ecef] px-3 py-2 text-[13px] text-[#22262b] outline-none"
        />
      </label>
      {end.reasonTooLong ? (
        <p id={reasonHintId} className="text-[12px] text-status-error-text">
          {t("reasonTooLong", { max: HAND_MATCH_NOTE_MAX })}
        </p>
      ) : null}
      {end.error ? (
        <InlineAlert tone={StatusTone.Error} title={end.error} />
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          size={ButtonSize.Small}
          variant={ButtonVariant.Ghost}
          disabled={end.isEnding}
          onClick={end.cancel}
        >
          {t("cancel")}
        </Button>
        <Button
          size={ButtonSize.Small}
          disabled={end.isEnding || end.reasonTooLong}
          onClick={() => void end.confirm()}
        >
          {t("confirm")}
        </Button>
      </div>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[12px] text-[#858c96]">{label}</dt>
      <dd className="mt-0.5 text-[#22262b]">{children}</dd>
    </div>
  );
}
