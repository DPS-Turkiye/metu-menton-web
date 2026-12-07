"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";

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
  // Escape closes the note wherever focus is, as a hover-opened note must be dismissable without moving the pointer.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPinned(false);
      setDismissed(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
  const shown = dismissed
    ? "hidden"
    : pinned
      ? "block"
      : "hidden group-hover:block group-has-focus-visible:block";
  return (
    <div
      className="group relative inline-flex"
      onMouseEnter={() => setDismissed(false)}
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
        onFocus={() => setDismissed(false)}
        onBlur={() => {
          setPinned(false);
          setDismissed(false);
        }}
        className="grid size-6 place-items-center rounded-full text-icon-muted hover:text-icon-strong focus-visible:outline-2 focus-visible:outline-border-selected"
      >
        <Info aria-hidden className="size-4" />
      </button>
      {/* The padding, not a margin, spaces the note from the icon, so the pointer never leaves the group on the way. */}
      <div
        id={id}
        role="tooltip"
        className={`${shown} absolute top-full right-0 z-20 w-64 pt-1`}
      >
        <div className="rounded-[12px] border border-border-default bg-background-surface p-3 text-left shadow-lg">
          {children}
        </div>
      </div>
    </div>
  );
}
