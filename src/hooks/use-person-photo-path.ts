"use client";

import { useSyncExternalStore } from "react";

import { personPhotoPath } from "@/lib/client/person-photo";

function noSubscription() {
  return () => {};
}

/**
 * Someone's photo address, known only in the browser: it is on the API host, which differs on a second site name
 * (lib/extra-sites), and the server cannot tell which name the page was opened on. The server render shows the
 * initials, so hydration never meets a different address.
 */
export function usePersonPhotoPath(personId: string): string | null {
  return useSyncExternalStore(
    noSubscription,
    () => personPhotoPath(personId),
    () => null,
  );
}
