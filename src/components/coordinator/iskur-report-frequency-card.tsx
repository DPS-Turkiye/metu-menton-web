// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonSize } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { useIskurReportFrequency } from "@/hooks/use-iskur-report-frequency";
import { useReportDayLabel } from "@/hooks/use-report-format";
import { IskurReportFrequency } from "@/interfaces/iskur-weeks";

const OPTIONS = Object.values(IskurReportFrequency);

/** The coordinator's choice for the whole program: work logs by week, by day, or both. */
export function IskurReportFrequencyCard({ programId }: { programId: string }) {
  const t = useTranslations("iskurReportFrequency");
  const dayLabel = useReportDayLabel();
  const state = useIskurReportFrequency(programId);
  const { setting } = state;
  return (
    <Card labelledBy="iskur-report-frequency" className="flex flex-col gap-4">
      <div>
        <h2
          id="iskur-report-frequency"
          className="type-title-card text-text-primary"
        >
          {t("title")}
        </h2>
        <p className="type-body-sm text-text-secondary">{t("hint")}</p>
      </div>
      {state.failed ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {t("loadFailed")}
        </p>
      ) : !setting ? (
        <p role="status" className="type-body-sm text-text-muted">
          {t("loading")}
        </p>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            state.save();
          }}
        >
          <p className="type-body-sm text-text-primary">
            {t("current", { option: t(`options.${setting.current}.name`) })}
            {setting.upcoming
              ? ` ${t("upcoming", {
                  day: dayLabel(setting.upcoming.from),
                  option: t(`options.${setting.upcoming.frequency}.name`),
                })}`
              : null}
          </p>
          <fieldset className="space-y-3">
            <legend className="sr-only">{t("title")}</legend>
            {OPTIONS.map((option) => (
              <div key={option} className="flex items-start gap-3">
                <input
                  type="radio"
                  id={`iskur-report-frequency-${option}`}
                  name="iskur-report-frequency"
                  checked={state.selected === option}
                  onChange={() => state.pick(option)}
                  aria-describedby={`iskur-report-frequency-${option}-hint`}
                  className="mt-0.5 size-5"
                />
                <div>
                  <label
                    htmlFor={`iskur-report-frequency-${option}`}
                    className="type-label text-text-primary"
                  >
                    {t(`options.${option}.name`)}
                  </label>
                  <p
                    id={`iskur-report-frequency-${option}-hint`}
                    className="type-caption text-text-muted"
                  >
                    {t(`options.${option}.hint`)}
                  </p>
                </div>
              </div>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              size={ButtonSize.Small}
              disabled={!state.canSave}
              aria-busy={state.busy}
            >
              {t("save")}
            </Button>
            <p className="type-caption text-text-muted">
              {t("startsOn", { day: dayLabel(setting.changesFrom) })}
            </p>
          </div>
        </form>
      )}
    </Card>
  );
}
