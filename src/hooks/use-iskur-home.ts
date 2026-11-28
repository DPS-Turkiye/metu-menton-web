"use client";

import { useQuery } from "@tanstack/react-query";

import { useIskurTeamReveal } from "@/hooks/use-iskur-team-reveal";
import { MENTOR_AVAILABILITY_SETTINGS_QUERY_KEY } from "@/hooks/use-mentor-profile";
import {
  usePeerMentorGate,
  usePeerMentorProfile,
  usePeerRequestDecision,
  useReceivedPeerRequests,
} from "@/hooks/use-peer-mentor-give";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  PeerMentorGateState,
  type PeerMentoringRequest,
} from "@/interfaces/peer-mentoring";
import { getAvailabilitySettings } from "@/lib/client/mentor-profile";
import {
  iskurBadgePending,
  iskurHomeMode,
  peerMentorCapacity,
} from "@/lib/peer-mentoring";
import { IskurHomeMode } from "@/types/iskur-student";

const HOME_WAITING_SHOWN = 3;

/** An İŞKUR intern still without the Akran Mentoru badge: their profile says "Rozet bekleniyor". */
export function useIskurBadgePending() {
  const gate = usePeerMentorGate();
  const { reveal } = useIskurTeamReveal();
  return reveal !== null && iskurBadgePending(gate);
}

/** The requests a published peer mentor received; for anyone else nothing is fetched and the lists stay empty. */
export function useIskurMentorRequests() {
  const gate = usePeerMentorGate();
  const earned =
    gate.state === PeerMentorGateState.Earned && !gate.sessionBehind;
  const profile = usePeerMentorProfile(earned);
  const received = useReceivedPeerRequests(Boolean(profile.data));
  return { gate, profile, received };
}

/**
 * The İŞKUR home blocks: which ones show (iskurHomeMode), the requests waiting for the mentor's answer with the
 * decision actions, and the "Mentor profilin" capacity. Queries run only for a published peer mentor.
 */
export function useIskurHome() {
  const { gate, profile, received } = useIskurMentorRequests();
  const hasProfile = Boolean(profile.data);
  // Capacity is saved with the availability settings (Mentorluk Ver's availability tab), not the profile, so read it
  // there like the Mentorluk Ver card does; only a published mentor has settings to read.
  const settings = useQuery({
    queryKey: MENTOR_AVAILABILITY_SETTINGS_QUERY_KEY,
    queryFn: getAvailabilitySettings,
    enabled: hasProfile,
  });
  const menteeCapacity =
    settings.data === undefined
      ? (profile.data?.menteeCapacity ?? null)
      : settings.data.menteeCapacity;
  const decision = usePeerRequestDecision();
  const loaded = received.query.data !== undefined;
  // Shares the team reveal's query: an İŞKUR intern works before the badge, so the training card says it is optional.
  const { reveal, placement, isLoading: revealLoading } = useIskurTeamReveal();
  const iskurIntern = reveal !== null;
  // Nothing until the profile answers (or if it fails), so a published mentor never sees the "create your profile" card.
  const mode =
    gate.isLoading || profile.isLoading || profile.error
      ? IskurHomeMode.None
      : iskurHomeMode(gate.state, hasProfile);
  return {
    mode,
    profile: profile.data ?? null,
    iskurIntern,
    /** The side column's channel card, until a placement shows them in "Ekibim"; not before the reveal answers. */
    showsChannelCard: !revealLoading && placement === null,
    /** The İŞKUR main blocks may still come: hold the main column so the layout does not jump when they do. */
    pending: revealLoading,
    /** "Yapılacaklar" and "Bu Haftam": an intern's week does not wait for the optional badge. */
    showsWeek: mode !== IskurHomeMode.None || iskurIntern,
    /** The first waiting requests; the rest are counted behind "Mentorluk Ver". */
    waiting: received.waiting.slice(0, HOME_WAITING_SHOWN),
    moreWaiting: Math.max(0, received.waiting.length - HOME_WAITING_SHOWN),
    loaded,
    decision,
    /** Only a request nobody has answered yet is "Yeni talep"; the others show their status. */
    isNew: (request: PeerMentoringRequest) =>
      request.status === MentorshipRequestStatus.Pending,
    // Until the requests load the mentee count is unknown, so the card waits instead of showing 0.
    capacity: loaded
      ? peerMentorCapacity(received.mentees.length, menteeCapacity)
      : null,
  };
}
