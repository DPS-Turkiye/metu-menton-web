import { describe, expect, it } from "vitest";

import { parseOfficeHoursEnabled } from "@/lib/office-hours-launch";

describe("parseOfficeHoursEnabled", () => {
  it.each(["true", "TRUE", " true "])("opens Office Hours for %j", (value) => {
    expect(parseOfficeHoursEnabled(value)).toBe(true);
  });

  it.each([undefined, "", " ", "false", "1", "yes", "on"])(
    "keeps Office Hours coming soon for %j",
    (value) => {
      expect(parseOfficeHoursEnabled(value)).toBe(false);
    },
  );
});
