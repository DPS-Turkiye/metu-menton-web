"use client";

import type { CSSProperties } from "react";

import { panesAround } from "@/lib/product-tour";
import type { Box } from "@/types/product-tour";

const PANE_CLASS = "fixed z-[70] bg-text-primary/55";

function boxStyle(box: Box): CSSProperties {
  return {
    top: box.top,
    left: box.left,
    width: box.width,
    height: box.height,
  };
}

/**
 * Dims the page around the highlighted element and catches clicks there, so only the element itself can be
 * pressed; the element gets one soft fill, no outline. Without an element the whole page is dimmed and the card
 * carries on alone.
 */
export function TourSpotlight({
  box,
  radius,
  viewport,
}: {
  box: Box | null;
  radius: string | null;
  viewport: { width: number; height: number };
}) {
  if (box === null) {
    return (
      <div
        aria-hidden
        data-testid="tour-backdrop"
        className={`${PANE_CLASS} inset-0`}
      />
    );
  }
  return (
    <>
      {Object.entries(panesAround(box, viewport)).map(([side, pane]) => (
        <div
          key={side}
          aria-hidden
          data-testid={`tour-pane-${side}`}
          className={PANE_CLASS}
          style={boxStyle(pane)}
        />
      ))}
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      <div
        aria-hidden
        data-testid="tour-highlight"
        className="pointer-events-none fixed z-[71] bg-brand-odtu-primary/15"
        style={{ ...boxStyle(box), borderRadius: radius ?? "12px" }}
      />
    </>
  );
}
