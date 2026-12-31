"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import { useId } from "react";

import { CoordinatorMentorshipsView } from "@/components/coordinator/mentorships-view";
import { CoordinatorPeerMatchesView } from "@/components/coordinator/peer-matches-view";
import { useCoordinatorMentorshipsTab } from "@/hooks/use-coordinator-peer-matches";
import { CoordinatorMentorshipsTab } from "@/types/coordinator-peer-matches";

const TABS = Object.values(CoordinatorMentorshipsTab);

/** Mentorluklarım: the peer matches and the mentorships, one tab each. */
export function CoordinatorMentorshipsTabs({
  initialSelectedId,
  tabParam,
  filterParam = null,
  programParam = null,
}: {
  initialSelectedId: string | null;
  tabParam: string | null;
  filterParam?: string | null;
  programParam?: string | null;
}) {
  const t = useTranslations("coordinatorMentorships.tabs");
  const { tab, setTab } = useCoordinatorMentorshipsTab(
    initialSelectedId,
    tabParam,
  );
  const baseId = useId();
  const tabId = (id: CoordinatorMentorshipsTab) => `${baseId}-${id}-tab`;
  const panelId = `${baseId}-panel`;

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
            id={tabId(id)}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={panelId}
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
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)}>
        {tab === CoordinatorMentorshipsTab.PeerMatches ? (
          <CoordinatorPeerMatchesView
            filterParam={filterParam}
            programParam={programParam}
          />
        ) : (
          <CoordinatorMentorshipsView initialSelectedId={initialSelectedId} />
        )}
      </div>
    </div>
  );
}
