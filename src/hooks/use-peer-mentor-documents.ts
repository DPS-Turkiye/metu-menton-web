"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useFileDownload } from "@/hooks/use-file-download";
import { IskurDocumentSlot } from "@/interfaces/iskur-onboarding";
import {
  PeerDocumentVisibility,
  PeerEvidenceType,
  type PeerMentorDocument,
} from "@/interfaces/peer-mentor-documents";
import type { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { ToastTone } from "@/interfaces/toast";
import {
  addPeerMentorFormDocument,
  addPeerMentorLink,
  deletePeerMentorDocument,
  downloadPeerMentorDocument,
  getOwnPeerMentorDocuments,
  getPeerMentorDocuments,
  getPeerMentorFormDocuments,
  updatePeerMentorDocumentVisibility,
  uploadPeerMentorDocument,
} from "@/lib/client/peer-mentor-documents";
import {
  canShareEvidence,
  evidenceCards,
  evidenceFileProblem,
  isShownToStudents,
  PEER_EVIDENCE_MAX_BYTES,
  requiredEvidence,
  sharedEvidence,
  uploadTypeOf,
  withVisibility,
} from "@/lib/peer-mentor-documents";
import {
  errorMessage,
  formatFileSize,
  httpUrlOrNull,
  typedUrlOrNull,
} from "@/lib/utils";
import { useToast } from "@/stores/toast-store";
import {
  EvidenceCard,
  EvidenceFileProblem,
  type EvidenceCardView,
} from "@/types/peer-mentor-evidence";

export const PEER_MENTOR_DOCUMENTS_QUERY_KEY = [
  "peer-mentoring",
  "documents",
] as const;
const FORM_DOCUMENTS_QUERY_KEY = [
  ...PEER_MENTOR_DOCUMENTS_QUERY_KEY,
  "form",
] as const;
const FORM_CARD: Record<IskurDocumentSlot, EvidenceCard> = {
  [IskurDocumentSlot.Cv]: EvidenceCard.Cv,
  [IskurDocumentSlot.Transcript]: EvidenceCard.Transcript,
};
const OWN_DOCUMENTS_QUERY_KEY = [
  ...PEER_MENTOR_DOCUMENTS_QUERY_KEY,
  "mine",
] as const;

/** How many of the documents the chosen categories require are uploaded; null until they load. */
export function usePeerRequiredDocuments(
  topics: readonly PeerTopicCategory[],
  linkedinUrl: string,
) {
  const documents = useQuery({
    queryKey: OWN_DOCUMENTS_QUERY_KEY,
    queryFn: getOwnPeerMentorDocuments,
  });
  if (!documents.data) return null;
  return requiredEvidence(
    evidenceCards(
      documents.data,
      topics,
      {},
      typedUrlOrNull(linkedinUrl) != null,
    ),
  );
}

/**
 * The wizard's "Belgeler ve kanıtlar" step. Files and links are saved as soon as they are added (the profile's
 * publish does not carry them). Every file starts hidden from students and has its own "Diğer öğrencilere göster"
 * switch; the portfolio card's menu changes every link on it and what the next link gets.
 */
export function usePeerMentorDocumentsStep({
  topics,
  linkedinUrl,
}: {
  topics: readonly PeerTopicCategory[];
  linkedinUrl: string;
}) {
  const t = useTranslations("iaIskur.wizard.documents");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const documents = useQuery({
    queryKey: OWN_DOCUMENTS_QUERY_KEY,
    queryFn: getOwnPeerMentorDocuments,
  });
  const [chosen, setChosen] = useState<
    Partial<Record<EvidenceCard, PeerDocumentVisibility>>
  >({});
  const [otherType, setOtherType] = useState(PeerEvidenceType.ReferenceLetter);
  const [linkDraft, setLinkDraft] = useState("");
  const [problem, setProblem] = useState<{
    card: EvidenceCard;
    message: string;
  } | null>(null);

  const cards = evidenceCards(
    documents.data ?? [],
    topics,
    chosen,
    typedUrlOrNull(linkedinUrl) != null,
  );
  const visibilityOf = (card: EvidenceCard) =>
    cards.find((view) => view.card === card)?.visibility ??
    PeerDocumentVisibility.VerificationOnly;
  // The prefix also covers the profile's copy, so a mentor who looks at their own profile sees the change.
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: PEER_MENTOR_DOCUMENTS_QUERY_KEY,
    });
  const setOwnVisibility = (
    documentId: string,
    value: PeerDocumentVisibility,
  ) =>
    queryClient.setQueryData<PeerMentorDocument[]>(
      OWN_DOCUMENTS_QUERY_KEY,
      (current) => current && withVisibility(current, documentId, value),
    );
  const toastError = (fallback: string) => (error: unknown) => {
    showToast({
      message: errorMessage(error, fallback),
      tone: ToastTone.Error,
    });
  };

  const upload = useMutation({
    mutationFn: (input: {
      card: EvidenceCard;
      file: File;
      type: PeerEvidenceType;
      visibility: PeerDocumentVisibility;
    }) => uploadPeerMentorDocument(input.file, input.type, input.visibility),
    onSuccess: () => refresh(),
    onError: (error, { card }) =>
      setProblem({ card, message: errorMessage(error, t("uploadFailed")) }),
  });

  const link = useMutation({
    mutationFn: (input: { url: string; visibility: PeerDocumentVisibility }) =>
      addPeerMentorLink(input),
    onSuccess: () => {
      setLinkDraft("");
      return refresh();
    },
    onError: (error) =>
      setProblem({
        card: EvidenceCard.Portfolio,
        message: errorMessage(error, t("linkFailed")),
      }),
  });

  // Nothing is offered while it loads or when it fails: uploading stays possible.
  const formDocuments = useQuery({
    queryKey: FORM_DOCUMENTS_QUERY_KEY,
    queryFn: getPeerMentorFormDocuments,
    retry: false,
  });
  const fromForm = useMutation({
    mutationFn: ({ slot }: { card: EvidenceCard; slot: IskurDocumentSlot }) =>
      // The form told the intern only coordinators see it; showing it to students is the mentor's own next step.
      addPeerMentorFormDocument({
        slot,
        visibility: PeerDocumentVisibility.VerificationOnly,
      }),
    onSuccess: () => refresh(),
    onError: (error, { card }) =>
      setProblem({ card, message: errorMessage(error, t("uploadFailed")) }),
  });

  const visibility = useMutation({
    mutationFn: async ({
      card,
      value,
    }: {
      card: EvidenceCard;
      value: PeerDocumentVisibility;
    }) => {
      const view = cards.find((item) => item.card === card);
      await Promise.all(
        (view?.documents ?? [])
          .filter((document) => document.visibility !== value)
          .map((document) =>
            updatePeerMentorDocumentVisibility(document.id, value),
          ),
      );
    },
    onSettled: () => refresh(),
    onError: toastError(t("visibilityFailed")),
  });

  // The switch moves at once and, if the server says no, only that file goes back. Switches stay usable meanwhile
  // (a disabled button would drop the keyboard focus); each change is its own request and the server keeps the last.
  const share = useMutation({
    mutationFn: ({
      document,
      visibility: value,
    }: {
      document: PeerMentorDocument;
      visibility: PeerDocumentVisibility;
    }) => updatePeerMentorDocumentVisibility(document.id, value),
    onMutate: async ({ document, visibility: value }) => {
      await queryClient.cancelQueries({ queryKey: OWN_DOCUMENTS_QUERY_KEY });
      setOwnVisibility(document.id, value);
      return { previous: document.visibility };
    },
    onError: (error, { document }, context) => {
      if (context) setOwnVisibility(document.id, context.previous);
      toastError(t("visibilityFailed"))(error);
    },
    onSettled: () => refresh(),
  });

  const remove = useMutation({
    mutationFn: (documentId: string) => deletePeerMentorDocument(documentId),
    onSuccess: () => refresh(),
    onError: toastError(t("removeFailed")),
  });

  const file = useOpenPeerMentorDocument(t("openFailed"));

  return {
    cards,
    required: requiredEvidence(cards),
    isLoading: documents.isLoading,
    loadError: documents.error,
    otherType,
    linkDraft,
    problemOf: (card: EvidenceCard) =>
      problem?.card === card ? problem.message : null,
    uploadingCard: upload.isPending ? upload.variables.card : null,
    isUploading: upload.isPending,
    isAddingLink: link.isPending,
    isChangingVisibility: visibility.isPending,
    /** Saves the file; `busyFileId` is the one on its way. */
    openFile: file.open,
    busyFileId: file.busyFileId,
    /** A saved link as an href, only when it is a web address. */
    linkHref: (url: string | null) => httpUrlOrNull(url),
    pickOtherType: setOtherType,
    setLinkDraft: (value: string) => {
      setProblem(null);
      setLinkDraft(value);
    },
    /** One upload at a time: a drop or a second pick while one is on its way is ignored. */
    pickFile: (card: EvidenceCard, file: File | undefined) => {
      if (!file || upload.isPending) return;
      const reason = evidenceFileProblem(file);
      if (reason) {
        setProblem({
          card,
          message:
            reason === EvidenceFileProblem.NotPdf
              ? t("notPdf")
              : t("tooLarge", { max: formatFileSize(PEER_EVIDENCE_MAX_BYTES) }),
        });
        return;
      }
      setProblem(null);
      // Type and visibility as the card shows them now, not when the request settles.
      upload.mutate({
        card,
        file,
        type: uploadTypeOf(card, otherType),
        visibility: visibilityOf(card),
      });
    },
    /** The İŞKUR form's file for an empty card, when the mentor gave one there. */
    formFileOf: (view: EvidenceCardView) =>
      view.documents.length === 0
        ? (formDocuments.data?.find(
            (file) => FORM_CARD[file.slot] === view.card,
          ) ?? null)
        : null,
    isUsingFormFile: fromForm.isPending,
    useFormFile: (card: EvidenceCard, slot: IskurDocumentSlot) => {
      if (fromForm.isPending || upload.isPending) return;
      setProblem(null);
      fromForm.mutate({ card, slot });
    },
    addLink: () => {
      if (link.isPending) return;
      const url = typedUrlOrNull(linkDraft);
      if (!url) {
        setProblem({ card: EvidenceCard.Portfolio, message: t("linkInvalid") });
        return;
      }
      setProblem(null);
      link.mutate({ url, visibility: visibilityOf(EvidenceCard.Portfolio) });
    },
    setVisibility: (card: EvidenceCard, value: PeerDocumentVisibility) => {
      setChosen((current) => ({ ...current, [card]: value }));
      visibility.mutate({ card, value });
    },
    remove: (documentId: string) => remove.mutate(documentId),
    canShare: (document: PeerMentorDocument) =>
      canShareEvidence(document.evidenceType),
    isShared: isShownToStudents,
    toggleShared: (document: PeerMentorDocument) => {
      if (!canShareEvidence(document.evidenceType)) return;
      share.mutate({
        document,
        visibility: isShownToStudents(document)
          ? PeerDocumentVisibility.VerificationOnly
          : PeerDocumentVisibility.Profile,
      });
    },
  };
}

export type PeerMentorDocumentsStep = ReturnType<
  typeof usePeerMentorDocumentsStep
>;

function useOpenPeerMentorDocument(failed: string) {
  const download = useFileDownload(failed);
  return {
    busyFileId: download.busyKey,
    open: (id: string, name: string) =>
      download.start(id, () => downloadPeerMentorDocument(id, name)),
  };
}

/** A peer mentor's evidence on their profile, as far as the viewer may see it. */
export function usePeerMentorSharedDocuments(mentorId: string) {
  const tType = useTranslations("iaIskur.wizard.documents.types");
  const tProfile = useTranslations("iaIskur.take.profile");
  const file = useOpenPeerMentorDocument(tProfile("openFailed"));
  const documents = useQuery({
    queryKey: [...PEER_MENTOR_DOCUMENTS_QUERY_KEY, "mentor", mentorId],
    queryFn: () => getPeerMentorDocuments(mentorId),
  });
  const { files, links } = sharedEvidence(documents.data ?? []);
  return {
    files: files.map((file) => ({
      id: file.id,
      name: file.originalFilename || tType(file.evidenceType),
      evidenceType: file.evidenceType,
    })),
    links,
    /** Saves the file; `busyFileId` is the one on its way. */
    openFile: file.open,
    busyFileId: file.busyFileId,
  };
}
