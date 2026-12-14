"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { SlotDayTimePicker } from "@/components/mentor-request/slot-day-time-picker";
import { usePeerSuggestTime } from "@/hooks/use-peer-session-proposals";

// Wide enough for four "09:00 · 30 dk" chips on a row.
const PANEL_CLASS =
  "w-full max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl outline-none";

/** "Başka saat öner": pick another of the mentor's free times; the other student confirms it. */
export function PeerSuggestTimeDialog({
  requestId,
  onClose,
}: {
  requestId: string;
  onClose: () => void;
}) {
  const t = useTranslations("peerSessionProposals.suggestDialog");
  const suggestion = usePeerSuggestTime(requestId, onClose);
  const titleId = useId();

  return (
    <ModalDialog
      labelledBy={titleId}
      onClose={onClose}
      panelClassName={PANEL_CLASS}
    >
      <div>
        <h2 id={titleId} className="text-[19px] font-semibold text-[#22262b]">
          {t("title")}
        </h2>
        <p className="mt-1 text-[12.5px] text-[#676e78]">{t("subtitle")}</p>
      </div>
      {suggestion.isLoading ? (
        <p role="status" className="text-sm text-[#858c96]">
          {t("loading")}
        </p>
      ) : suggestion.loadError ? (
        <p role="alert" className="text-sm text-[#b42318]">
          {suggestion.loadError.message}
        </p>
      ) : suggestion.slots.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#d6dade] px-4 py-5 text-sm text-[#676e78]">
          {t("empty")}
        </p>
      ) : (
        <SlotDayTimePicker
          slots={suggestion.slots}
          disabled={suggestion.isSuggesting}
          onPick={suggestion.suggest}
        />
      )}
      {suggestion.suggestError ? (
        <p role="alert" className="text-sm text-[#b42318]">
          {suggestion.suggestError.message}
        </p>
      ) : null}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 items-center justify-center rounded-full border border-[#d4d8dd] bg-white px-3.5 text-[12.5px] font-medium text-[#4a5059] hover:bg-[#f8f9fa]"
        >
          {t("close")}
        </button>
      </div>
    </ModalDialog>
  );
}
