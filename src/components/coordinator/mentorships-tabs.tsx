"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { CoordinatorMentorshipsView } from "@/components/coordinator/mentorships-view";
import { CoordinatorPeerMatchesView } from "@/components/coordinator/peer-matches-view";
import { useCoordinatorMentorshipsTab } from "@/hooks/use-coordinator-peer-matches";
import { CoordinatorMentorshipsTab } from "@/types/coordinator-peer-matches";

const TABS = Object.values(CoordinatorMentorshipsTab);

/** Mentorluklarım: the peer matches and the mentorships, one tab each. */
export function CoordinatorMentorshipsTabs({
  initialSelectedId,
}: {
  initialSelectedId: string | null;
}) {
  const t = useTranslations("coordinatorMentorships.tabs");
  const { tab, setTab } = useCoordinatorMentorshipsTab(initialSelectedId);

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label={t("label")}
        className="flex gap-1 border-b border-[#eef0f2]"
      >
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={
              "px-4 py-2.5 text-[13.5px] transition " +
              (tab === id
                ? "border-b-2 border-[#22262b] font-medium text-[#22262b]"
                : "text-[#676e78] hover:text-[#22262b]")
            }
          >
            {t(id)}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={t(tab)}>
        {tab === CoordinatorMentorshipsTab.PeerMatches ? (
          <CoordinatorPeerMatchesView />
        ) : (
          <CoordinatorMentorshipsView initialSelectedId={initialSelectedId} />
        )}
      </div>
    </div>
  );
}
