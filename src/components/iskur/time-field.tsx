"use client";

import { useState } from "react";

import { maskTypedTime, typedTime } from "@/lib/typed-time";

const TIME_TEXT_MAX = 5;

/**
 * A typed 24-hour time ("10:00"). A native `type="time"` follows the browser's locale and shows AM/PM in English
 * ones, so this is a text field: it hands up "HH:mm", or "" while what is typed is not a time yet.
 */
export function TimeField({
  value,
  onChange,
  label,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  className: string;
}) {
  const [text, setText] = useState(value);
  const [reported, setReported] = useState(value);
  // A value set from outside (a draft loaded, a day added) replaces what is typed; our own reports do not.
  if (value !== reported) {
    setReported(value);
    if ((typedTime(text) ?? "") !== value) setText(value);
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={TIME_TEXT_MAX}
      value={text}
      placeholder={placeholder}
      aria-label={label}
      onChange={(event) => {
        const masked = maskTypedTime(event.target.value);
        const time = typedTime(masked) ?? "";
        setText(masked);
        setReported(time);
        onChange(time);
      }}
      onBlur={() => {
        const time = typedTime(text);
        if (time) setText(time);
      }}
      className={className}
    />
  );
}
