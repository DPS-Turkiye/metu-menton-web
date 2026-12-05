// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { Toggle } from "@/components/ia/toggle";
import {
  useSessionRecordingActions,
  useSessionRecordingConsent,
} from "@/hooks/use-session-recording";
import type {
  Appointment,
  AppointmentRecording,
} from "@/interfaces/appointment";
import {
  hasSessionRecording,
  sessionRecordingHref,
} from "@/lib/session-recording";

/**
 * Recording a peer session: the consent text and the viewer's switch while it may change, who has agreed, and the
 * way to the transcript and report once they are stored.
 */
export function SessionRecordingCard({
  appointment,
  recording,
}: {
  appointment: Appointment;
  recording: AppointmentRecording;
}) {
  const t = useTranslations("iaStudent.appointments.recording");
  const consent = useSessionRecordingConsent(appointment.id);
  const actions = useSessionRecordingActions(appointment.id);
  const name = appointment.counterpart.fullName;
  const both = recording.mine && recording.theirs;
  const canAgree = recording.withinHours && !recording.sharedRoom;
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-background-subtle px-3.5 py-3">
      <p className="type-label text-text-primary">{t("title")}</p>
      {recording.changeable ? (
        <>
          <p className="type-body-sm text-text-secondary">{t("consent")}</p>
          {/* Where nothing can be agreed to, a consent given earlier can still be taken back. */}
          {canAgree || recording.mine ? (
            <Toggle
              label={t("toggle")}
              checked={recording.mine}
              onChange={consent.setConsent}
            />
          ) : null}
          {recording.withinHours ? null : (
            <p className="type-body-sm text-text-muted">{t("outsideHours")}</p>
          )}
          {recording.sharedRoom ? (
            <p className="type-body-sm text-text-muted">{t("sharedRoom")}</p>
          ) : null}
          <p className="type-body-sm text-text-secondary">
            {recording.theirs
              ? t("theirsYes", { name })
              : t("theirsNo", { name })}
          </p>
          {both && canAgree ? (
            <p className="type-body-sm text-text-primary">{t("both")}</p>
          ) : null}
          {appointment.onlineUrl ? null : (
            <p className="type-body-sm text-text-muted">{t("needsLink")}</p>
          )}
        </>
      ) : (
        <p className="type-body-sm text-text-secondary">
          {recording.deleted
            ? t("deleted")
            : recording.expired
              ? t("expired")
              : recording.stopped
                ? t("stopped")
                : recording.missed
                  ? t("missed")
                  : both
                    ? t("recorded")
                    : t("notRecorded")}
        </p>
      )}
      {recording.stoppable ? (
        <p className="type-body-sm text-text-muted">{t("inRoom")}</p>
      ) : null}
      {recording.stoppable ? (
        <Button
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Small}
          className="w-fit"
          disabled={actions.busy}
          onClick={actions.stop}
        >
          {t("stop")}
        </Button>
      ) : null}
      {recording.deletable && !actions.confirmingDelete ? (
        <Button
          variant={ButtonVariant.Ghost}
          size={ButtonSize.Small}
          className="w-fit"
          onClick={actions.askToDelete}
        >
          {t("delete")}
        </Button>
      ) : null}
      {recording.deletable && actions.confirmingDelete ? (
        <div className="flex flex-col gap-2">
          <p className="type-body-sm text-text-secondary">
            {t("deleteConfirm")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={ButtonVariant.Primary}
              size={ButtonSize.Small}
              disabled={actions.busy}
              onClick={actions.confirmDelete}
            >
              {t("deleteYes")}
            </Button>
            <Button
              variant={ButtonVariant.Ghost}
              size={ButtonSize.Small}
              onClick={actions.cancelDelete}
            >
              {t("deleteNo")}
            </Button>
          </div>
        </div>
      ) : null}
      {actions.error ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {actions.error}
        </p>
      ) : null}
      {consent.error ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {consent.error}
        </p>
      ) : null}
      {hasSessionRecording(appointment) ? (
        <Button
          href={sessionRecordingHref(appointment.id)}
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Small}
          className="w-fit"
        >
          {t("view")}
        </Button>
      ) : null}
    </div>
  );
}
