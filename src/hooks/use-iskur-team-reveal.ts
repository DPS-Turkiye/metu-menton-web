"use client";

import { useQuery } from "@tanstack/react-query";

import {
  IskurPlacementStatus,
  IskurTeamRole,
} from "@/interfaces/iskur-workspace";
import { ClientApiError } from "@/lib/client/api";
import { getIskurTeamReveal } from "@/lib/client/iskur-onboarding";
import { revealGroups, revealIntro } from "@/lib/iskur-onboarding";

export const iskurTeamRevealQueryKey = ["iskur-team-reveal"] as const;

const NOT_FOUND = 404;

/**
 * The intern's team on the student's Ana Sayfa ("Ekibim", Figma 6.1, with 5.7's details). Someone who is not an İŞKUR intern gets nothing: the
 * backend answers 404 and the home shows its usual content.
 */
export function useIskurTeamReveal(enabled = true) {
  const query = useQuery({
    queryKey: iskurTeamRevealQueryKey,
    queryFn: async () => {
      try {
        return await getIskurTeamReveal();
      } catch (error) {
        if (error instanceof ClientApiError && error.status === NOT_FOUND)
          return null;
        throw error;
      }
    },
    retry: false,
    enabled,
  });
  const reveal = query.data ?? null;
  const placement = reveal?.placement ?? null;
  return {
    isLoading: query.isLoading,
    /** No answer yet (or not asked): whether the student is an intern is still unknown. */
    isPending: query.isPending,
    /** The reveal could not be read; `reveal` is null without meaning "not an intern". */
    failed: query.isError,
    reveal,
    placement,
    provisional: placement?.status === IskurPlacementStatus.Provisional,
    leads: placement?.myRole === IskurTeamRole.Leader,
    groups: placement ? revealGroups(placement.team.people) : [],
    intro: placement ? revealIntro(placement) : null,
  };
}
