"use client";

import { Star } from "lucide-react";
import { useTranslations } from "next-intl";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import { NameSuffix } from "@/components/student/peer-mentor-directory";
import { usePeerSessionRating } from "@/hooks/use-peer-session-outcome";
import {
  PEER_SESSION_BENEFIT_IDS,
  PEER_SESSION_STARS,
} from "@/lib/peer-session-outcome";

/** "Değerlendirildi" on a session the mentee has rated; it can't be rated again. */
export function PeerSessionRated() {
  const t = useTranslations("iaIskur.session.rating");
  return <span className="type-label text-text-secondary">{t("rated")}</span>;
}

/** Told to the mentee in place of the rating when their mentor marked the session as a no-show. */
export function PeerSessionMarkedNoShow() {
  const t = useTranslations("iaIskur.session.outcome");
  return (
    <span className="type-body-sm text-text-secondary">
      {t("menteeNoShow")}
    </span>
  );
}

/** The mentee's "Görüşmeyi değerlendir" on a past peer session, and its short form: stars and optional benefits. */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function PeerSessionRatingAction({
  meetingId,
  name,
}: {
  meetingId: string;
  /** The mentor's name: in the button for a screen reader, and in the form's title. */
  name: string;
}) {
  const t = useTranslations("iaIskur.session.rating");
  const form = usePeerSessionRating(meetingId);
  const id = `peer-session-rating-${meetingId}`;
  const titleId = `${id}-title`;
  const starsLegendId = `${id}-stars`;
  return (
    <>
      <Button
        variant={ButtonVariant.Secondary}
        size={ButtonSize.Small}
        onClick={form.start}
      >
        {t("button")}
        <NameSuffix name={name} />
      </Button>
      {form.open ? (
        <ModalDialog
          labelledBy={titleId}
          onClose={form.close}
          panelClassName="w-full max-w-[520px] rounded-[28px] bg-background-surface p-7 shadow-modal outline-none"
        >
          <form
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              form.submit();
            }}
          >
            <div className="space-y-2">
              <h2 id={titleId} className="type-h3 text-text-primary">
                {t("title")}
              </h2>
              <p className="type-body-sm text-text-secondary">
                {t("body", { name })}
              </p>
              <p className="type-body-sm text-text-secondary">
                {t("visibility")}
              </p>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend
                id={starsLegendId}
                className="type-label text-text-primary"
              >
                {t("starsLegend")}
              </legend>
              <div
                role="radiogroup"
                aria-labelledby={starsLegendId}
                aria-required="true"
                className="mt-2 flex gap-1"
              >
                {PEER_SESSION_STARS.map((value) => (
                  <label
                    key={value}
                    className="cursor-pointer rounded-full p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-border-selected"
                  >
                    <input
                      type="radio"
                      name={`${id}-stars`}
                      value={value}
                      checked={form.stars === value}
                      onChange={() => form.setStars(value)}
                      aria-label={t("star", { count: value })}
                      className="sr-only"
                    />
                    <Star
                      aria-hidden
                      strokeWidth={1.5}
                      data-filled={value <= form.stars}
                      className="size-7 text-icon-default data-[filled=true]:fill-current data-[filled=true]:text-status-warning-text"
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="type-label text-text-primary">
                {t("benefitsLegend")}
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {PEER_SESSION_BENEFIT_IDS.map((benefit) => (
                  <label
                    key={benefit}
                    className="flex cursor-pointer items-center gap-2 rounded-full border border-border-control px-3.5 py-2 type-body-sm text-text-primary has-[:checked]:border-border-selected has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-border-selected"
                  >
                    <input
                      type="checkbox"
                      checked={form.benefits.has(benefit)}
                      onChange={() => form.toggleBenefit(benefit)}
                      className="accent-current"
                    />
                    {t(`benefits.${benefit}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            {form.error ? (
              <InlineAlert tone={StatusTone.Error} title={form.error} />
            ) : null}
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant={ButtonVariant.Ghost}
                onClick={form.close}
                disabled={form.submitting}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={form.submitting}>
                {form.submitting ? t("sending") : t("send")}
              </Button>
            </div>
          </form>
        </ModalDialog>
      ) : null}
    </>
  );
}
