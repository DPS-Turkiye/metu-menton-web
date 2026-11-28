"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import type { IskurDocumentSlot } from "@/interfaces/iskur-onboarding";
import { ToastTone } from "@/interfaces/toast";
import { downloadIskurApplicationDocument } from "@/lib/client/iskur-onboarding";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * Runs a file save (a download from the backend, on the browser's session) and says so when it fails. A file is
 * fetched and saved rather than linked: a link to the API would carry no session from this origin's page.
 */
export function useFileDownload() {
  const t = useTranslations("apiErrors");
  const { showToast } = useToast();
  const download = useMutation({
    mutationFn: (save: () => Promise<void>) => save(),
    onError: (error: Error) =>
      showToast({
        message: errorMessage(error, t("fileOpenFailed")),
        tone: ToastTone.Error,
      }),
  });
  return (save: () => Promise<void>) => download.mutate(save);
}

/** The coordinator's "CV" and "Transkript" in an intern's placement preferences. */
export function useIskurApplicationDocument(programId: string) {
  const download = useFileDownload();
  return (userId: string, slot: IskurDocumentSlot, fileName: string) =>
    download(() =>
      downloadIskurApplicationDocument(programId, userId, slot, fileName),
    );
}
