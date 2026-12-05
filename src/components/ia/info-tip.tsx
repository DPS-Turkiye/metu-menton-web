"use client";

import { Info } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

/**
 * An info icon whose note opens on hover, on keyboard focus and on tap, and closes on Escape. The note is also the
 * button's description, so a screen reader hears it on focus.
 */
export function InfoTip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const shown = dismissed
    ? "hidden"
    : pinned
      ? "block"
      : "hidden group-hover:block group-has-focus-visible:block";
  return (
    <div
      className="group relative inline-flex"
      onMouseLeave={() => setDismissed(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        aria-expanded={pinned}
        onClick={() => {
          setDismissed(false);
          setPinned((current) => !current);
        }}
        onBlur={() => {
          setPinned(false);
          setDismissed(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          setPinned(false);
          setDismissed(true);
        }}
        className="grid size-6 place-items-center rounded-full text-icon-muted hover:text-icon-strong focus-visible:outline-2 focus-visible:outline-border-selected"
      >
        <Info aria-hidden className="size-4" />
      </button>
      <div
        id={id}
        role="tooltip"
        className={`${shown} absolute top-full right-0 z-20 mt-1 w-64 rounded-[12px] border border-border-default bg-background-surface p-3 text-left shadow-lg`}
      >
        {children}
      </div>
    </div>
  );
}
