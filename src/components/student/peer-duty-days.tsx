// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { CalendarDays } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import type { MentorDutyHours } from "@/hooks/use-mentor-duty-hours";
import { ISKUR_ONBOARDING_HREF } from "@/lib/iskur-onboarding";

/** The duty days an intern chose on their İŞKUR form, by name, beside their mentoring hours; or that none are saved. */
export function PeerDutyDays({ hours }: { hours: MentorDutyHours }) {
  const t = useTranslations("iaIskur.hours.dutyDays");
  const tDay = useTranslations("options.weekday");
  const locale = useLocale();
  if (hours.days === null) return null;
  if (hours.days.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-border-default bg-background-subtle px-4 py-3">
        <CalendarDays aria-hidden className="size-4 text-icon-default" />
        <p className="flex-1 type-body-sm text-text-secondary">{t("none")}</p>
        <Button
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Small}
          href={ISKUR_ONBOARDING_HREF}
        >
          {t("open")}
        </Button>
      </div>
    );
  }
  return (
    <p className="flex items-center gap-2 type-body-sm text-text-primary">
      <CalendarDays aria-hidden className="size-4 text-icon-default" />
      {t("saved", {
        days: new Intl.ListFormat(locale, { type: "conjunction" }).format(
          hours.days.map((day) => tDay(day)),
        ),
      })}
    </p>
  );
}
