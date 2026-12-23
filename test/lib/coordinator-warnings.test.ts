import { describe, expect, it } from "vitest";

import { CoordinatorWarningKind } from "@/interfaces/coordinator-warning";
import {
  groupWarnings,
  minutesAsHours,
  spansPrograms,
  warningKey,
  warningMessageHref,
} from "@/lib/coordinator-warnings";
import { createCoordinatorWarning } from "@test/fixtures/coordinator-warnings";

describe("coordinator warnings", () => {
  it("groups the warnings in the home's order and leaves empty kinds out", () => {
    const unanswered = createCoordinatorWarning({
      kind: CoordinatorWarningKind.UnansweredMessage,
      subjectKey: "c1/l1",
    });
    const quiet = createCoordinatorWarning({ subjectKey: "s1" });
    const quieter = createCoordinatorWarning({ subjectKey: "s2" });

    expect(groupWarnings([unanswered, quiet, quieter])).toEqual([
      {
        kind: CoordinatorWarningKind.InactiveStudent,
        warnings: [quiet, quieter],
      },
      {
        kind: CoordinatorWarningKind.UnansweredMessage,
        warnings: [unanswered],
      },
    ]);
    expect(groupWarnings([])).toEqual([]);
  });

  it("keys a warning by program, kind and subject", () => {
    expect(
      warningKey(
        createCoordinatorWarning({
          kind: CoordinatorWarningKind.IskurHoursBehind,
          subjectKey: "s1/2026-12-14",
        }),
      ),
    ).toBe("p1|ISKUR_HOURS_BEHIND|s1/2026-12-14");
  });

  it("links to the person's Mesajlar thread in the warning's program", () => {
    expect(
      warningMessageHref(
        createCoordinatorWarning({
          programId: "p/1",
          person: { id: "s&1", fullName: "Zeynep Kaya" },
        }),
      ),
    ).toBe("/coordinator/messages?program=p%2F1&student=s%261");
  });

  it("shows minutes as hours with at most one decimal", () => {
    expect(minutesAsHours(660)).toBe(11);
    expect(minutesAsHours(330)).toBe(5.5);
    expect(minutesAsHours(100)).toBe(1.7);
    expect(minutesAsHours(0)).toBe(0);
  });

  it("knows when the lines come from more than one program", () => {
    const one = createCoordinatorWarning();
    expect(spansPrograms([one, createCoordinatorWarning()])).toBe(false);
    expect(
      spansPrograms([one, createCoordinatorWarning({ programId: "p2" })]),
    ).toBe(true);
  });
});
