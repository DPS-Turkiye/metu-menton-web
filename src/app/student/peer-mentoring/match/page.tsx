import { Suspense } from "react";

import { PeerMatchView } from "@/components/student/peer-match-view";

// The answers are in the URL, so the view renders under Suspense.
export default function StudentPeerMatchPage() {
  return (
    <Suspense>
      <PeerMatchView />
    </Suspense>
  );
}
