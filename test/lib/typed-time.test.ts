import { describe, expect, it } from "vitest";

import { maskTypedTime, typedTime } from "@/lib/typed-time";

describe("maskTypedTime", () => {
  it.each([
    ["", ""],
    ["1", "1"],
    ["10", "10"],
    ["100", "10:0"],
    ["1000", "10:00"],
    ["10:00", "10:00"],
    ["930", "9:30"],
    ["10000", "10:00"],
    ["1a0:3b0", "10:30"],
    ["2400", "24:00"],
    ["2500", "25:00"],
    ["245", "2:45"],
    ["1:", "1:"],
    ["1:3", "1:3"],
    ["1:30", "1:30"],
    ["2:400", "24:00"],
  ])("shows %j as %j", (typed, shown) => {
    expect(maskTypedTime(typed)).toBe(shown);
  });
});

describe("typedTime", () => {
  it.each([
    ["9", "09:00"],
    ["09", "09:00"],
    ["9:30", "09:30"],
    ["14:00", "14:00"],
    [" 23:59 ", "23:59"],
    ["0:00", "00:00"],
  ])("reads %j as %j", (typed, time) => {
    expect(typedTime(typed)).toBe(time);
  });

  it.each(["", "24", "24:00", "10:6", "10:60", "2 PM", "1000", "ab"])(
    "refuses %j",
    (typed) => {
      expect(typedTime(typed)).toBeNull();
    },
  );
});
