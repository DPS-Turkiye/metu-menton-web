"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { iskurOnboardingQueryKey } from "@/hooks/use-iskur-onboarding";
import { getIskurOnboarding } from "@/lib/client/iskur-onboarding";
import {
  iskurOnboardingDeferred,
  iskurOnboardingGateTarget,
} from "@/lib/iskur-onboarding";

const noSubscription = () => () => {};

/**
 * Sends a new İŞKUR intern from any student page to the onboarding form until they send it, and holds the page
 * while that is being decided so it does not flash first. It runs in the browser because the sign-in it needs is
 * the browser's own; "Sonra hatırlat" lets the intern in for the rest of the browser session.
 */
export function useIskurOnboardingGate() {
  const router = useRouter();
  // The server has no document.cookie; it renders as "not deferred" and the browser corrects it after hydration.
  const deferred = useSyncExternalStore(
    noSubscription,
    () => iskurOnboardingDeferred(document.cookie),
    () => false,
  );
  const query = useQuery({
    queryKey: iskurOnboardingQueryKey,
    queryFn: getIskurOnboarding,
    retry: false,
    enabled: !deferred,
  });
  const target = iskurOnboardingGateTarget(query.data, deferred);

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  // Only the first answer is waited for. A form that could not be read has no data, so a later refetch (another
  // screen reads the same form) puts it back to "pending"; holding the page then would unmount that screen, end the
  // fetch and mount it again, over and over.
  return { holding: !deferred && (!query.isFetched || target !== null) };
}
