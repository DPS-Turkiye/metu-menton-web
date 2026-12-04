"use client";

import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";

import type { ProgramFeature } from "@/interfaces/program";
import type { AnnouncementThread } from "@/interfaces/program-announcement";
import {
  getMyAnnouncements,
  getProgramAnnouncements,
  postProgramAnnouncement,
} from "@/lib/client/program-announcements";
import { POLL_INTERVAL, polling } from "@/lib/poll";
import {
  announcementThreads,
  iskurChannelsHref,
  MAX_ANNOUNCEMENT_LENGTH,
} from "@/lib/program-announcements";

export const ANNOUNCEMENTS_QUERY_KEY = ["program-announcements"] as const;

/**
 * A student's, team member's or mentor's read-only "Duyurular" threads, one per program. `linkedProgramId` opens that
 * program's thread (a notification's `?announcements=`); a new `linkedChannelId` (`?channel=`) closes it for the
 * channel.
 */
export function useMyAnnouncements(
  linkedProgramId: string | null = null,
  linkedChannelId: string | null = null,
) {
  const [openProgramId, setOpenProgramId] = useState<string | null>(
    linkedProgramId,
  );
  // A new link (another notification) opens its program's thread, or for a channel link none, like `?channel=`
  // does for channels.
  const link = `${linkedProgramId ?? ""}|${linkedChannelId ?? ""}`;
  const [syncedLink, setSyncedLink] = useState(link);
  if (syncedLink !== link) {
    setSyncedLink(link);
    setOpenProgramId(linkedProgramId);
  }
  const query = useQuery({
    queryKey: [...ANNOUNCEMENTS_QUERY_KEY, "mine"],
    queryFn: getMyAnnouncements,
    ...polling(POLL_INTERVAL.background),
  });
  const threads = announcementThreads(query.data ?? []);
  const active =
    threads.find((thread) => thread.programId === openProgramId) ?? null;
  return {
    threads,
    isLoading: query.isLoading,
    openProgramId,
    active,
    /** A thread is on screen, or a linked one is still loading: whatever it covers stays unread. */
    covering: Boolean(openProgramId) && (query.isLoading || Boolean(active)),
    open: setOpenProgramId,
    close: () => setOpenProgramId(null),
  };
}

export type MyAnnouncements = ReturnType<typeof useMyAnnouncements>;

/**
 * The coordinator's "Duyurular": one thread per program they run, and posting to the open one. An İŞKUR program's
 * thread has no composer: `channelsHref` sends the coordinator to its Genel Duyurular.
 */
export function useCoordinatorAnnouncements(
  programs: {
    id: string;
    name: string;
    features?: readonly ProgramFeature[] | undefined;
  }[],
) {
  const queryClient = useQueryClient();
  const [openProgramId, setOpenProgramId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const lists = useQueries({
    queries: programs.map((program) => ({
      queryKey: [...ANNOUNCEMENTS_QUERY_KEY, "program", program.id],
      queryFn: () => getProgramAnnouncements(program.id),
    })),
  });
  const threads: AnnouncementThread[] = programs.map((program, index) => {
    const announcements = lists[index]?.data ?? [];
    return {
      programId: program.id,
      programName: program.name,
      latest: announcements[0] ?? null,
      announcements,
    };
  });
  const post = useMutation({
    mutationFn: ({ programId, body }: { programId: string; body: string }) =>
      postProgramAnnouncement(programId, body),
    onSuccess: (_created, { programId }) => {
      setDraft("");
      void queryClient.invalidateQueries({
        queryKey: [...ANNOUNCEMENTS_QUERY_KEY, "program", programId],
      });
    },
  });
  const trimmed = draft.trim();
  const active =
    threads.find((thread) => thread.programId === openProgramId) ?? null;
  const activeProgram = programs.find(
    (program) => program.id === active?.programId,
  );
  const channelsHref = activeProgram ? iskurChannelsHref(activeProgram) : null;

  return {
    threads,
    openProgramId,
    active,
    open: (programId: string) => {
      setOpenProgramId(programId);
      setDraft("");
      post.reset();
    },
    close: () => setOpenProgramId(null),
    draft,
    setDraft: (value: string) =>
      setDraft(value.slice(0, MAX_ANNOUNCEMENT_LENGTH)),
    channelsHref,
    canSend:
      Boolean(active) && !channelsHref && trimmed.length > 0 && !post.isPending,
    send: () => {
      if (active && !channelsHref && trimmed)
        post.mutate({ programId: active.programId, body: trimmed });
    },
    sending: post.isPending,
    sendError: post.error,
  };
}

export type CoordinatorAnnouncements = ReturnType<
  typeof useCoordinatorAnnouncements
>;
