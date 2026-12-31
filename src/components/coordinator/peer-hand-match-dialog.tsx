"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import { SlotDayTimePicker } from "@/components/mentor-request/slot-day-time-picker";
import {
  usePeerHandMatchForm,
  type PeerHandMatchForm,
} from "@/hooks/use-peer-hand-match";
import {
  categoryOf,
  HAND_MATCH_NOTE_MAX,
} from "@/lib/coordinator-peer-matches";
import { formatDateTime } from "@/lib/utils";

const FIELD =
  "mt-1 h-10 w-full rounded-xl border border-[#e9ecef] bg-white px-3 text-[13px] text-[#22262b] outline-none disabled:opacity-60";
const LABEL = "block text-[12.5px] text-[#676e78]";

/** "Yeni eşleşme": a student, one of the program's peer mentors, a category and the first session's time. */
export function PeerHandMatchDialog({
  programOptions,
  initialProgramId,
  onClose,
}: {
  programOptions: readonly { id: string; name: string }[];
  initialProgramId: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("coordinatorPeerMatches.handMatch");
  const titleId = useId();
  const hintId = useId();
  const form = usePeerHandMatchForm({ initialProgramId, onDone: onClose });
  const busy = form.isSubmitting;

  return (
    <ModalDialog
      labelledBy={titleId}
      describedBy={hintId}
      onClose={() => {
        if (!busy) onClose();
      }}
      panelClassName="w-full max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl outline-none"
    >
      <h2 id={titleId} className="type-h4 text-text-primary">
        {t("title")}
      </h2>
      <p id={hintId} className="type-body-sm text-text-secondary">
        {t("hint")}
      </p>

      <label className={LABEL}>
        {t("program")}
        <select
          value={form.programId ?? ""}
          disabled={busy}
          onChange={(event) => form.setProgramId(event.target.value || null)}
          className={FIELD}
        >
          <option value="">—</option>
          {programOptions.map((program) => (
            <option key={program.id} value={program.id}>
              {program.name}
            </option>
          ))}
        </select>
      </label>

      {form.programId ? <People form={form} busy={busy} /> : null}

      {form.error ? (
        <InlineAlert tone={StatusTone.Error} title={form.error} />
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          size={ButtonSize.Small}
          variant={ButtonVariant.Ghost}
          disabled={busy}
          onClick={onClose}
        >
          {t("cancel")}
        </Button>
        <Button
          size={ButtonSize.Small}
          disabled={!form.canSubmit}
          onClick={() => void form.submit()}
        >
          {t("submit")}
        </Button>
      </div>
    </ModalDialog>
  );
}

function People({ form, busy }: { form: PeerHandMatchForm; busy: boolean }) {
  const t = useTranslations("coordinatorPeerMatches.handMatch");
  const tTopic = useTranslations("peerTopics");
  const noteHintId = useId();

  if (form.candidates.isLoading) {
    return (
      <p role="status" className="type-body-sm text-text-muted">
        {t("loading")}
      </p>
    );
  }
  if (form.candidates.isError) {
    return (
      <InlineAlert tone={StatusTone.Error} title={t("candidatesFailed")} />
    );
  }
  if (form.students.length === 0) {
    return <InlineAlert tone={StatusTone.Info} title={t("noStudents")} />;
  }
  if (form.mentors.length === 0) {
    return <InlineAlert tone={StatusTone.Info} title={t("noMentors")} />;
  }

  return (
    <>
      <label className={LABEL}>
        {t("student")}
        <select
          value={form.pick.studentId ?? ""}
          disabled={busy}
          onChange={(event) => form.chooseStudent(event.target.value || null)}
          className={FIELD}
        >
          <option value="">{t("studentPlaceholder")}</option>
          {form.students.map((student) => (
            <option key={student.id} value={student.id}>
              {t("studentOption", {
                name: student.fullName,
                active: student.activeMatches,
                open: student.openRequests,
              })}
            </option>
          ))}
        </select>
      </label>

      <label className={LABEL}>
        {t("category")}
        <select
          value={form.pick.category ?? ""}
          disabled={busy}
          onChange={(event) =>
            form.chooseCategory(categoryOf(event.target.value))
          }
          className={FIELD}
        >
          <option value="">{t("categoryPlaceholder")}</option>
          {form.categories.map((category) => (
            <option key={category} value={category}>
              {tTopic(category)}
            </option>
          ))}
        </select>
      </label>

      <label className={LABEL}>
        {t("mentor")}
        <select
          value={form.pick.mentorId ?? ""}
          disabled={busy}
          onChange={(event) => form.chooseMentor(event.target.value || null)}
          className={FIELD}
        >
          <option value="">{t("mentorPlaceholder")}</option>
          {form.mentors.map((mentor) => (
            <option key={mentor.id} value={mentor.id}>
              {mentor.menteeCapacity === null
                ? t("mentorOptionNoLimit", {
                    name: mentor.fullName,
                    active: mentor.activeMentees,
                  })
                : t("mentorOption", {
                    name: mentor.fullName,
                    active: mentor.activeMentees,
                    capacity: mentor.menteeCapacity,
                  })}
            </option>
          ))}
        </select>
      </label>

      {form.warnings.length > 0 ? (
        <div className="space-y-2 rounded-2xl bg-status-warning-bg p-3 type-body-sm text-status-warning-text">
          <ul className="list-disc space-y-1 pl-5">
            {form.warnings.map((warning) => (
              <li key={warning}>{t(`warnings.${warning}`)}</li>
            ))}
          </ul>
          {form.mentorFull ? null : (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.pick.override}
                disabled={busy}
                onChange={(event) => form.setOverride(event.target.checked)}
              />
              {t("override")}
            </label>
          )}
        </div>
      ) : null}

      <SlotField form={form} busy={busy} />

      <div>
        <label className={LABEL}>
          {t("note")}
          <textarea
            value={form.note}
            disabled={busy}
            rows={3}
            aria-invalid={form.noteTooLong}
            aria-describedby={noteHintId}
            onChange={(event) => form.setNote(event.target.value)}
            className="mt-1 w-full rounded-xl border border-[#e9ecef] px-3 py-2 text-[13px] text-[#22262b] outline-none"
          />
        </label>
        <p
          id={noteHintId}
          className={`mt-1 text-[12px] ${form.noteTooLong ? "text-status-error-text" : "text-[#858c96]"}`}
        >
          {form.noteTooLong
            ? t("noteTooLong", { max: HAND_MATCH_NOTE_MAX })
            : t("noteHint", { max: HAND_MATCH_NOTE_MAX })}
        </p>
      </div>
    </>
  );
}

function SlotField({ form, busy }: { form: PeerHandMatchForm; busy: boolean }) {
  const t = useTranslations("coordinatorPeerMatches.handMatch");
  const locale = useLocale();
  const { slots } = form;

  return (
    <div role="group" aria-label={t("slot")} className="space-y-2">
      <p className="text-[12.5px] text-[#676e78]">{t("slot")}</p>
      {!slots.pairPicked ? (
        <p className="type-body-sm text-text-muted">{t("slotNeedsPair")}</p>
      ) : slots.isLoading ? (
        <p role="status" className="type-body-sm text-text-muted">
          {t("slotsLoading")}
        </p>
      ) : slots.loadError ? (
        <InlineAlert tone={StatusTone.Error} title={t("slotsFailed")} />
      ) : slots.none ? (
        <InlineAlert tone={StatusTone.Warning} title={t("noSlots")} />
      ) : (
        <>
          <SlotDayTimePicker
            slots={slots.list}
            disabled={busy}
            onPick={form.chooseSlot}
            selectedId={slots.selected?.id ?? null}
          />
          <p aria-live="polite" className="type-body-sm text-text-primary">
            {slots.selected
              ? t("picked", {
                  time: formatDateTime(slots.selected.startsAt, locale),
                })
              : null}
          </p>
        </>
      )}
    </div>
  );
}
