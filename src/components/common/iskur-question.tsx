// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

const ANSWERS = [
  { value: true, label: "yes" },
  { value: false, label: "no" },
] as const;

/** "Are you an İŞKUR student?", with what each answer means. */
export function IskurQuestion({
  answer,
  onAnswer,
  disabled = false,
}: {
  answer: boolean | null;
  onAnswer: (iskurStudent: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("iskurQuestion");
  const name = useId();
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 type-label text-text-primary">
        {t("question")}
        <span className="text-text-accent"> *</span>
      </legend>
      {ANSWERS.map(({ value, label }) => (
        <label
          key={label}
          className="flex cursor-pointer items-start gap-3 rounded-input border border-border-control bg-background-surface px-4 py-3 has-checked:border-border-selected"
        >
          <input
            type="radio"
            name={name}
            required
            checked={answer === value}
            onChange={() => onAnswer(value)}
            className="mt-1"
          />
          <span>
            <span className="block type-label text-text-primary">
              {t(label)}
            </span>
            <span className="block type-body-sm text-text-secondary">
              {t(`${label}Hint`)}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
