import { PeerReportDetailView } from "@/components/coordinator/peer-report-detail-view";

export default async function CoordinatorPeerWeeklyReportPage({
  params,
}: {
  params: Promise<{ id: string; reportId: string }>;
}) {
  const { id, reportId } = await params;
  return (
    <PeerReportDetailView key={reportId} programId={id} reportId={reportId} />
  );
}
