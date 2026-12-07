import { SessionRecordingScreen } from "@/components/student/session-recording-screen";

export default async function SessionRecordingPage({
  params,
}: {
  params: Promise<{ meetingId: string }>;
}) {
  const { meetingId } = await params;
  return <SessionRecordingScreen meetingId={meetingId} />;
}
