import { CoordinatorMessagesView } from "@/components/coordinator/messages-view";
import { messagesLinkStart } from "@/lib/coordinator-messages";

type Search = {
  conversation?: string;
  program?: string;
  mentor?: string;
  team?: string;
  student?: string;
};

/** `?program=&mentor=` (or `&team=`, or `&student=`) opens that thread, creating it the first time. */
export default async function CoordinatorMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const { conversation, program, mentor, team, student } = await searchParams;
  const start = messagesLinkStart(program, { mentor, team, student });
  return (
    <CoordinatorMessagesView
      link={{ conversationId: conversation ?? null, start }}
    />
  );
}
