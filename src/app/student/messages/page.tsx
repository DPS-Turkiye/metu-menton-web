import { StudentMessagesView } from "@/components/student/student-messages-view";
import { firstSearchParam } from "@/lib/iskur-channels";
import { ANNOUNCEMENTS_PARAM } from "@/lib/program-announcements";

export default async function StudentMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <StudentMessagesView
      linkedChannelId={firstSearchParam(params.channel)}
      linkedProgramId={firstSearchParam(params[ANNOUNCEMENTS_PARAM])}
    />
  );
}
