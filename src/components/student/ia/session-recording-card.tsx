// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { Toggle } from "@/components/ia/toggle";
import { useSessionRecordingConsent } from "@/hooks/use-session-recording";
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
  const name = appointment.counterpart.fullName;
  const both = recording.mine && recording.theirs;
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-background-subtle px-3.5 py-3">
      <p className="type-label text-text-primary">{t("title")}</p>
      {recording.changeable ? (
        <>
          <p className="type-body-sm text-text-secondary">{t("consent")}</p>
          <Toggle
            label={t("toggle")}
            checked={recording.mine}
            disabled={consent.isSaving}
            onChange={consent.setConsent}
          />
          <p className="type-body-sm text-text-secondary">
            {recording.theirs
              ? t("theirsYes", { name })
              : t("theirsNo", { name })}
          </p>
          {both ? (
            <p className="type-body-sm text-text-primary">{t("both")}</p>
          ) : null}
          {appointment.onlineUrl ? null : (
            <p className="type-body-sm text-text-muted">{t("needsLink")}</p>
          )}
        </>
      ) : (
        <p className="type-body-sm text-text-secondary">
          {both ? t("recorded") : t("notRecorded")}
        </p>
      )}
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
