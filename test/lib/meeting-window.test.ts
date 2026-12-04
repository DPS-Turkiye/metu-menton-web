import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openMeetingWindow } from "@/lib/meeting-window";

const HREF = "https://meet.google.com/abc-defg-hij";
const popup = { opener: {} as unknown, location: { replace: vi.fn() } };
const open = vi.fn();

function browser(outerWidth: number, roomy = true) {
  vi.stubGlobal("outerWidth", outerWidth);
  vi.stubGlobal("outerHeight", 1000);
  vi.stubGlobal("screenX", 0);
  vi.stubGlobal("screenY", 0);
  vi.stubGlobal("matchMedia", () => ({ matches: roomy }));
}

describe("openMeetingWindow", () => {
  beforeEach(() => {
    popup.opener = {};
    open.mockReset().mockReturnValue(popup);
    vi.stubGlobal("open", open);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("takes half the browser, but never less than 480 or more than 1100 wide", () => {
    for (const [outer, width] of [
      [800, 480],
      [1440, 720],
      [3000, 1100],
    ] as const) {
      browser(outer);
      expect(openMeetingWindow(HREF)).toBe(true);
      expect(open).toHaveBeenLastCalledWith(
        "",
        "_blank",
        `popup=yes,resizable=yes,width=${width},height=850,left=0,top=0`,
      );
    }
  });

  it("leaves the link to open a tab where there is no room or no way to tell", () => {
    browser(1440, false);
    expect(openMeetingWindow(HREF)).toBe(false);
    vi.stubGlobal("matchMedia", undefined);
    Reflect.deleteProperty(window, "matchMedia");
    expect(openMeetingWindow(HREF)).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
});
