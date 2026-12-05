import { PeerReportsView } from "@/components/coordinator/peer-reports-view";

export default async function CoordinatorPeerReportsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PeerReportsView programId={id} />;
}
