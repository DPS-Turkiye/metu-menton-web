"use client";

import { IskurMessagesView } from "@/components/iskur/iskur-messages-view";
import { useMyAnnouncements } from "@/hooks/use-program-announcements";

/** The student's Mesajlar: their program's Duyurular, then their İŞKUR channels, if any. */
export function StudentMessagesView({
  linkedChannelId,
  linkedProgramId,
}: {
  linkedChannelId: string | null;
  linkedProgramId: string | null;
}) {
  const announcements = useMyAnnouncements(linkedProgramId, linkedChannelId);
  return (
    <IskurMessagesView
      linkedChannelId={linkedChannelId}
      announcements={announcements}
    />
  );
}
