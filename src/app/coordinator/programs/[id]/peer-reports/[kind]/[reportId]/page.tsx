import { notFound } from "next/navigation";

import { PeerReportDetailView } from "@/components/coordinator/peer-report-detail-view";
import { kindFromSlug } from "@/lib/peer-report-review";

export default async function CoordinatorPeerReportPage({
  params,
}: {
  params: Promise<{ id: string; kind: string; reportId: string }>;
}) {
  const { id, kind, reportId } = await params;
  const reportKind = kindFromSlug(kind);
  if (!reportKind) notFound();
  return (
    <PeerReportDetailView
      key={reportId}
      programId={id}
      kind={reportKind}
      reportId={reportId}
    />
  );
}
