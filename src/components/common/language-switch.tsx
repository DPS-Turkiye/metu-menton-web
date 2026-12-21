"use client";

import { useTranslations } from "next-intl";

import { useLanguageSwitch } from "@/hooks/use-language-switch";
import { ENGLISH_ENABLED, Locale } from "@/lib/i18n";

const LOCALES = [Locale.Tr, Locale.En] as const;

/** Türkçe / English; hidden until English is switched on for this environment. */
export function LanguageSwitch({
  enabled = ENGLISH_ENABLED,
}: {
  enabled?: boolean;
}) {
  return enabled ? <LanguageButtons /> : null;
}

function LanguageButtons() {
  const t = useTranslations("language");
  const { locale, setLocale } = useLanguageSwitch();
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="inline-flex rounded-full border border-[#e4e7ea] p-0.5 text-xs font-medium"
    >
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          onClick={() => setLocale(option)}
          className={`rounded-full px-3 py-1 ${
            locale === option ? "bg-[#22262b] text-white!" : "text-[#676e78]!"
          }`}
        >
          {t(option)}
        </button>
      ))}
    </div>
  );
}

/**
 * The same choice as menu radio items, for the account menu behind the avatar: the language is one click away on
 * every page instead of inside the settings dialog. Hidden while English is off.
 */
export function LanguageMenuItems({
  itemClassName,
  onChosen,
  enabled,
}: {
  itemClassName: string;
  onChosen: () => void;
  enabled: boolean;
}) {
  return enabled ? (
    <LanguageRadios itemClassName={itemClassName} onChosen={onChosen} />
  ) : null;
}

function LanguageRadios({
  itemClassName,
  onChosen,
}: {
  itemClassName: string;
  onChosen: () => void;
}) {
  const t = useTranslations("language");
  const { locale, setLocale } = useLanguageSwitch();
  return (
    <div role="group" aria-label={t("label")}>
      <div role="separator" className="h-px bg-[#eceef0]" />
      <p className="px-4 pt-2.5 text-[11px] font-semibold uppercase text-[#858c96]">
        {t("label")}
      </p>
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          role="menuitemradio"
          aria-checked={locale === option}
          lang={option}
          tabIndex={-1}
          onClick={() => {
            onChosen();
            if (locale !== option) setLocale(option);
          }}
          className={itemClassName}
        >
          <span aria-hidden className="w-4 text-center">
            {locale === option ? "✓" : ""}
          </span>
          {t(option)}
        </button>
      ))}
    </div>
  );
}
