// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { ISKUR_FIELD_CLASS } from "@/components/student/iskur-ui";
import { useSessionMeetLink } from "@/hooks/use-session-recording";
import type { Appointment } from "@/interfaces/appointment";

/** The peer mentor's Google Meet link for an online session: both sides join with it, and so can the recording bot. */
export function SessionMeetLinkField({
  appointment,
}: {
  appointment: Appointment;
}) {
  const t = useTranslations("iaStudent.appointments.meetLink");
  const meetLink = useSessionMeetLink(appointment);
  const hintId = `meet-link-hint-${appointment.id}`;
  const errorId = `meet-link-error-${appointment.id}`;
  return (
    <form
      // The browser's own URL check would refuse a link typed without "https://", which the Meet check accepts.
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        meetLink.save();
      }}
    >
      <label className="flex flex-col gap-2">
        <span className="type-label text-text-primary">{t("label")}</span>
        <input
          type="url"
          inputMode="url"
          className={ISKUR_FIELD_CLASS}
          value={meetLink.link}
          placeholder={t("placeholder")}
          aria-describedby={meetLink.error ? `${hintId} ${errorId}` : hintId}
          aria-invalid={meetLink.error ? true : undefined}
          onChange={(event) => meetLink.setLink(event.target.value)}
        />
      </label>
      <p id={hintId} className="type-body-sm text-text-muted">
        {t("hint")}
      </p>
      {meetLink.error ? (
        <p
          id={errorId}
          role="alert"
          className="type-body-sm text-status-error-text"
        >
          {meetLink.error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant={ButtonVariant.Secondary}
        size={ButtonSize.Small}
        className="w-fit"
        disabled={meetLink.unchanged || meetLink.isSaving}
      >
        {t("save")}
      </Button>
    </form>
  );
}
