"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import type { IskurDocumentSlot } from "@/interfaces/iskur-onboarding";
import { ToastTone } from "@/interfaces/toast";
import { downloadIskurApplicationDocument } from "@/lib/client/iskur-onboarding";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * Runs a file save (a download from the backend, on the browser's session) and says so when it fails, with the
 * backend's reason when it gives one, else `failed`. `busyKey` is the file on its way, for its button. A file is fetched and saved rather than linked: a link to the
 * API would carry no session from this origin's page. A second click while a file is on its way is ignored.
 */
export function useFileDownload(failed?: string) {
  const t = useTranslations("apiErrors");
  const { showToast } = useToast();
  const download = useMutation({
    mutationFn: ({ save }: { key: string; save: () => Promise<void> }) =>
      save(),
    onError: (error: Error) =>
      showToast({
        message: errorMessage(error, failed ?? t("fileOpenFailed")),
        tone: ToastTone.Error,
      }),
  });
  // A ref, not isPending: two clicks in the same tick both see the render before the mutation started.
  const busy = useRef(false);
  return {
    busyKey: download.isPending ? download.variables.key : null,
    start: (key: string, save: () => Promise<void>) => {
      if (busy.current) return;
      busy.current = true;
      download.mutate(
        { key, save },
        {
          onSettled: () => {
            busy.current = false;
          },
        },
      );
    },
  };
}

/** One intern's one document: the placement dialog can move to another intern while a file is on its way. */
export const iskurApplicationDocumentKey = (
  userId: string,
  slot: IskurDocumentSlot,
) => `${userId}:${slot}`;

/** The coordinator's "CV" and "Transkript" in an intern's placement preferences. */
export function useIskurApplicationDocument(programId: string) {
  const download = useFileDownload();
  return {
    /** The {@link iskurApplicationDocumentKey} of the file on its way. */
    busyKey: download.busyKey,
    openDocument: (userId: string, slot: IskurDocumentSlot, fileName: string) =>
      download.start(iskurApplicationDocumentKey(userId, slot), () =>
        downloadIskurApplicationDocument(programId, userId, slot, fileName),
      ),
  };
}
