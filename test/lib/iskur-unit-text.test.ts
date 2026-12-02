import { describe, expect, it } from "vitest";

import {
  iskurUnitExamples,
  iskurUnitText,
  IskurUnitText,
} from "@/lib/iskur-onboarding";

describe("iskurUnitText", () => {
  it("knows the default structure's units, and nothing about a renamed one", () => {
    expect(iskurUnitText("Kreatif ve Dijital Üretim")).toBe(
      IskurUnitText.Creative,
    );
    expect(iskurUnitText(" Etki ve Organizasyon ")).toBe(IskurUnitText.Impact);
    expect(iskurUnitText("Yeni birim")).toBeNull();
  });

  it("has example work for every default unit, and none for a renamed one", () => {
    for (const text of Object.values(IskurUnitText)) {
      expect(iskurUnitExamples(text)).toHaveLength(4);
    }
    expect(iskurUnitExamples(null)).toEqual([]);
  });
});
