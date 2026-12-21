"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { NameSuffix } from "@/components/student/peer-mentor-directory";
import { usePeerSessionOutcome } from "@/hooks/use-peer-session-outcome";
import {
  PeerSessionMark,
  PeerSessionOutcome,
} from "@/types/peer-session-outcome";

const MARKED_KEY = {
  [PeerSessionOutcome.Held]: "markedHeld",
  [PeerSessionOutcome.NoShow]: "markedNoShow",
} as const;

/**
 * The mentor's "Görüşme yapıldı" and "Gelmedi" on a past peer session, or, once one is marked, what was marked and
 * its undo while the session's report isn't sent. Only held sessions count in the program's report.
 */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function PeerSessionOutcomeActions({
  meetingId,
  outcome,
  name,
  undoable,
}: {
  meetingId: string;
  outcome: PeerSessionOutcome;
  /** False once the report is sent: the backend keeps the mark, so no undo is offered. */
  undoable: boolean;
  /** The mentee's name, read after each button so a screen reader tells the cards apart. */
  name: string;
}) {
  const t = useTranslations("iaIskur.session.outcome");
  const { pending, mark } = usePeerSessionOutcome(meetingId, outcome);
  if (outcome === PeerSessionOutcome.Unmarked) {
    return (
      <>
        <Button
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Small}
          disabled={pending}
          onClick={() => mark(PeerSessionMark.Held)}
        >
          {t("held")}
          <NameSuffix name={name} />
        </Button>
        <Button
          variant={ButtonVariant.Ghost}
          size={ButtonSize.Small}
          disabled={pending}
          onClick={() => mark(PeerSessionMark.NoShow)}
        >
          {t("noShow")}
          <NameSuffix name={name} />
        </Button>
      </>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-3">
      <span className="type-label text-text-secondary">
        {t(MARKED_KEY[outcome])}
      </span>
      {undoable ? (
        <Button
          variant={ButtonVariant.Tertiary}
          size={ButtonSize.Small}
          disabled={pending}
          onClick={() => mark(PeerSessionMark.Undo)}
        >
          {t("undo")}
          <NameSuffix name={name} />
        </Button>
      ) : null}
    </span>
  );
}
