import { useTranslations } from "next-intl";

import type { PeerSessionState } from "@/interfaces/program-report";
import { PEER_SESSION_STATE_CHIP } from "@/lib/program-peer-sessions";

/** A peer session's state, worded and coloured as the program report's Görüşmeler list shows it. */
export function PeerSessionStateChip({ state }: { state: PeerSessionState }) {
  const t = useTranslations("programReport.peerSessions");
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-medium ${PEER_SESSION_STATE_CHIP[state]}`}
    >
      {t(`states.${state}`)}
    </span>
  );
}
