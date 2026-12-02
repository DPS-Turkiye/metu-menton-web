import { PeerMentorPublicProfile } from "@/components/student/peer-mentor-public-profile";
import { peerMatchAnswersIn } from "@/lib/peer-match";

export default async function StudentPeerMentorPage({
  params,
  searchParams,
}: {
  params: Promise<{ mentorId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { mentorId } = await params;
  return (
    <PeerMentorPublicProfile
      mentorId={mentorId}
      answers={peerMatchAnswersIn(await searchParams)}
    />
  );
}
