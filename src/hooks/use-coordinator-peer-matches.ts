"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useCoordinatorPrograms } from "@/hooks/use-coordinator-programs";
import { getCoordinatorPeerMatches } from "@/lib/client/coordinator-peer-matches";
import { MENTORSHIP_PAGE_SIZE } from "@/lib/coordinator-mentorships";
import {
  filterPeerMatches,
  initialMentorshipsTab,
  initialPeerMatchChoice,
  peerMatchFilterCounts,
  peerMatchPrograms,
} from "@/lib/coordinator-peer-matches";
import type { CoordinatorMentorshipsTab } from "@/types/coordinator-peer-matches";

export const COORDINATOR_PEER_MATCHES_QUERY_KEY = [
  "coordinator-peer-matches",
] as const;

export function useCoordinatorPeerMatches(programId: string | null) {
  return useQuery({
    queryKey: [...COORDINATOR_PEER_MATCHES_QUERY_KEY, programId],
    queryFn: () => getCoordinatorPeerMatches(programId),
  });
}

/** Mentorluklarım's two tabs: peer matches first, unless a link opened one mentorship or the list's tab. */
export function useCoordinatorMentorshipsTab(
  initialSelectedId: string | null,
  tabParam: string | null,
) {
  const [tab, setTab] = useState<CoordinatorMentorshipsTab>(() =>
    initialMentorshipsTab(initialSelectedId, tabParam),
  );
  return { tab, setTab };
}

/** Akran eşleşmeleri: the program, ongoing/ended and search filters, paging and the open match. */
export function useCoordinatorPeerMatchList(
  filterParam: string | null = null,
  programParam: string | null = null,
) {
  const programs = useCoordinatorPrograms();
  const initial = initialPeerMatchChoice(filterParam, programParam);
  const [programId, setProgramIdState] = useState(initial.programId);
  const [filter, setFilterState] = useState(initial.filter);
  const [search, setSearchState] = useState("");
  const [limit, setLimit] = useState(MENTORSHIP_PAGE_SIZE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [handMatchOpen, setHandMatchOpen] = useState(false);
  const query = useCoordinatorPeerMatches(programId);
  const programOptions = peerMatchPrograms(programs.data ?? []);

  const matches = query.data ?? [];
  const filtered = filterPeerMatches(matches, { filter, search });
  const resetting =
    <T>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setLimit(MENTORSHIP_PAGE_SIZE);
    };

  return {
    query,
    programOptions,
    programId,
    /** Another program's list no longer holds the open match, so the drawer closes. */
    setProgramId: resetting((value: string | null) => {
      setProgramIdState(value);
      setSelectedId(null);
    }),
    filter,
    setFilter: resetting(setFilterState),
    counts: peerMatchFilterCounts(matches),
    search,
    setSearch: resetting(setSearchState),
    visible: filtered.slice(0, limit),
    hasMore: filtered.length > limit,
    showMore: () => setLimit((value) => value + MENTORSHIP_PAGE_SIZE),
    /** The open match; null once it is no longer in the list (another program was picked). */
    selected: matches.find((match) => match.requestId === selectedId) ?? null,
    open: setSelectedId,
    close: () => setSelectedId(null),
    /** "Yeni eşleşme" needs a program whose peer mentoring the caller runs. */
    canHandMatch: programOptions.length > 0,
    handMatchOpen,
    openHandMatch: () => setHandMatchOpen(true),
    closeHandMatch: () => setHandMatchOpen(false),
  };
}
