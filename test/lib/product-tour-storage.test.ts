import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  readTourOutcome,
  readTourRun,
  settleLegacyTour,
  tourSeen,
  writeTourOutcome,
  writeTourRun,
} from "@/lib/product-tour-storage";
import { TourOutcome, TourPhase, TourRole } from "@/types/product-tour";

const RUN_KEY = "menton.productTour.v1.run:user-1";

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("tour outcome", () => {
  it("is null until the user finishes or skips the role's tour", () => {
    expect(readTourOutcome("user-1", TourRole.Student)).toBeNull();
  });

  it("is kept per user and per role", () => {
    writeTourOutcome("user-1", TourRole.Student, TourOutcome.Skipped);
    expect(readTourOutcome("user-1", TourRole.Student)).toBe(
      TourOutcome.Skipped,
    );
    expect(readTourOutcome("user-1", TourRole.Academician)).toBeNull();
    expect(readTourOutcome("user-2", TourRole.Student)).toBeNull();
  });

  it("ignores a value it did not write", () => {
    window.localStorage.setItem(
      `menton.productTour.v1:user-1:${TourRole.Student}`,
      "maybe",
    );
    expect(readTourOutcome("user-1", TourRole.Student)).toBeNull();
  });

  it("treats blocked storage as not seen and does not throw when saving", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readTourOutcome("user-1", TourRole.Student)).toBeNull();
    expect(() =>
      writeTourOutcome("user-1", TourRole.Student, TourOutcome.Completed),
    ).not.toThrow();
  });
});

describe("tourSeen", () => {
  it("counts the tour's own outcome, finished or skipped", () => {
    expect(tourSeen("user-1", TourRole.IskurIntern)).toBe(false);
    writeTourOutcome("user-1", TourRole.IskurIntern, TourOutcome.Skipped);
    expect(tourSeen("user-1", TourRole.IskurIntern)).toBe(true);
  });

  it("keeps an earlier tour closed once a later one was seen, but not the other way round", () => {
    writeTourOutcome("user-1", TourRole.IskurIntern, TourOutcome.Completed);
    expect(tourSeen("user-1", TourRole.IskurNewcomer)).toBe(true);
    expect(tourSeen("user-1", TourRole.PeerMentor)).toBe(false);
  });
});

describe("settleLegacyTour", () => {
  it("counts the student's current tour as finished when they finished an old one", () => {
    writeTourOutcome("user-1", TourRole.Student, TourOutcome.Completed);
    settleLegacyTour("user-1", TourRole.IskurIntern);
    expect(readTourOutcome("user-1", TourRole.IskurIntern)).toBe(
      TourOutcome.Completed,
    );
  });

  it("leaves the new tour open once for a student who skipped the old one", () => {
    writeTourOutcome("user-1", TourRole.Student, TourOutcome.Skipped);
    settleLegacyTour("user-1", TourRole.IskurNewcomer);
    expect(readTourOutcome("user-1", TourRole.IskurNewcomer)).toBeNull();
  });

  it("settles only once, so the tours of the student's later steps still open", () => {
    writeTourOutcome("user-1", TourRole.Student, TourOutcome.Completed);
    settleLegacyTour("user-1", TourRole.IskurNewcomer);
    settleLegacyTour("user-1", TourRole.IskurIntern);
    expect(readTourOutcome("user-1", TourRole.IskurNewcomer)).toBe(
      TourOutcome.Completed,
    );
    expect(tourSeen("user-1", TourRole.IskurIntern)).toBe(false);
  });

  it("does not let the old İŞKUR tour, skipped or finished, keep the intern's tours closed", () => {
    writeTourOutcome("user-1", TourRole.PeerMentor, TourOutcome.Skipped);
    settleLegacyTour("user-1", TourRole.IskurNewcomer);
    expect(tourSeen("user-1", TourRole.IskurNewcomer)).toBe(false);

    writeTourOutcome("user-2", TourRole.PeerMentor, TourOutcome.Completed);
    settleLegacyTour("user-2", TourRole.IskurNewcomer);
    expect(readTourOutcome("user-2", TourRole.IskurNewcomer)).toBe(
      TourOutcome.Completed,
    );
    expect(tourSeen("user-2", TourRole.IskurIntern)).toBe(false);
  });

  it("keeps a request tour outcome saved after the rework", () => {
    settleLegacyTour("user-1", TourRole.IskurIntern);
    writeTourOutcome("user-1", TourRole.PeerMentor, TourOutcome.Completed);
    settleLegacyTour("user-1", TourRole.IskurIntern);
    expect(readTourOutcome("user-1", TourRole.PeerMentor)).toBe(
      TourOutcome.Completed,
    );
  });

  it("settles with no tour to open too, and never touches the old tours' own outcomes", () => {
    writeTourOutcome("user-1", TourRole.Student, TourOutcome.Completed);
    settleLegacyTour("user-1", null);
    settleLegacyTour("user-1", TourRole.PeerMentee);
    expect(readTourOutcome("user-1", TourRole.PeerMentee)).toBeNull();
    expect(readTourOutcome("user-1", TourRole.Student)).toBe(
      TourOutcome.Completed,
    );
  });

  it("keeps a new tour's own outcome", () => {
    writeTourOutcome("user-1", TourRole.Student, TourOutcome.Completed);
    writeTourOutcome("user-1", TourRole.IskurIntern, TourOutcome.Skipped);
    settleLegacyTour("user-1", TourRole.IskurIntern);
    expect(readTourOutcome("user-1", TourRole.IskurIntern)).toBe(
      TourOutcome.Skipped,
    );
  });
});

describe("tour run", () => {
  it("is null when the tab's storage is blocked, and saving does not throw", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readTourRun("user-1")).toBeNull();
    expect(() => writeTourRun("user-1", null)).not.toThrow();
  });

  it("comes back as it was saved, and is gone once cleared", () => {
    const run = {
      role: TourRole.PeerMentor,
      phase: TourPhase.Step,
      stepIndex: 2,
    };
    writeTourRun("user-1", run);
    expect(readTourRun("user-1")).toEqual(run);
    writeTourRun("user-1", null);
    expect(readTourRun("user-1")).toBeNull();
  });

  it("refuses text that is not JSON", () => {
    window.sessionStorage.setItem(RUN_KEY, "{not json");
    expect(readTourRun("user-1")).toBeNull();
  });

  it.each([
    ["not an object", "3"],
    ["null", "null"],
    [
      "an unknown role",
      JSON.stringify({ role: "ADMIN", phase: TourPhase.Step, stepIndex: 0 }),
    ],
    [
      "an unknown phase",
      JSON.stringify({ role: TourRole.Student, phase: "X", stepIndex: 0 }),
    ],
    [
      "a step given as text",
      JSON.stringify({
        role: TourRole.Student,
        phase: TourPhase.Step,
        stepIndex: "1",
      }),
    ],
    [
      "a negative step",
      JSON.stringify({
        role: TourRole.Student,
        phase: TourPhase.Step,
        stepIndex: -1,
      }),
    ],
    [
      "a fractional step",
      JSON.stringify({
        role: TourRole.Student,
        phase: TourPhase.Step,
        stepIndex: 1.5,
      }),
    ],
    [
      "a step the tour no longer has",
      JSON.stringify({
        role: TourRole.Academician,
        phase: TourPhase.Step,
        stepIndex: 4,
      }),
    ],
  ])("refuses a saved run with %s", (_name, saved) => {
    window.sessionStorage.setItem(RUN_KEY, saved);
    expect(readTourRun("user-1")).toBeNull();
  });
});
