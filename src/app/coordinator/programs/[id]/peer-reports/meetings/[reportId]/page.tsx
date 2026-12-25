import { PeerMeetingReportView } from "@/components/coordinator/peer-meeting-report-view";

export default async function CoordinatorPeerMeetingReportPage({
  params,
}: {
  params: Promise<{ id: string; reportId: string }>;
}) {
  const { id, reportId } = await params;
  return (
    <PeerMeetingReportView key={reportId} programId={id} reportId={reportId} />
  );
}
