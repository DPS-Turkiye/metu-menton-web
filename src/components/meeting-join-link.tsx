"use client";

import type { MouseEvent, ReactNode } from "react";

import { openMeetingWindow } from "@/lib/meeting-window";
import { httpUrlOrNull } from "@/lib/utils";

/** The join link of a meeting: a window beside the page on a computer, a tab everywhere else. */
export function MeetingJoinLink({
  href,
  className,
  ariaLabel,
  children,
}: {
  href: string;
  className: string;
  /** A fuller name when the visible text alone doesn't say which meeting it opens. */
  ariaLabel?: string | undefined;
  children: ReactNode;
}) {
  const join = (event: MouseEvent<HTMLAnchorElement>) => {
    // The link can sit inside a card that is itself clickable.
    event.stopPropagation();
    const asked = event.metaKey || event.ctrlKey || event.shiftKey;
    const target = httpUrlOrNull(href);
    if (asked || event.altKey || !target) return;
    if (openMeetingWindow(target)) event.preventDefault();
  };
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={ariaLabel}
      onClick={join}
      className={className}
    >
      {children}
    </a>
  );
}
