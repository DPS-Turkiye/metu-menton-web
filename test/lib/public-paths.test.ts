import { describe, expect, it } from "vitest";

import { isPublicPath, safeNextPath } from "@/lib/public-paths";

describe("safeNextPath", () => {
  it("keeps an in-app path", () => {
    expect(safeNextPath("/programs/42?tab=onaylar")).toBe(
      "/programs/42?tab=onaylar",
    );
  });

  // Each of these is read by browsers as another site.
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "evil.example",
  ])("drops %j", (next) => {
    expect(safeNextPath(next)).toBeNull();
  });

  it("drops nothing", () => {
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath("")).toBeNull();
  });
});

describe("isPublicPath", () => {
  // A mail's unsubscribe link: its token is the proof.
  it("opens the unsubscribe page signed out, and nothing under it", () => {
    expect(isPublicPath("/unsubscribe")).toBe(true);
    expect(isPublicPath("/unsubscribe/other")).toBe(false);
  });

  // OTG's "Menton'a git" button and its redirect back reach these signed out.
  it("lets a signed-out visitor through OTG's start and callback paths", () => {
    expect(isPublicPath("/auth/otg/start")).toBe(true);
    expect(isPublicPath("/auth/otg/callback")).toBe(true);
    expect(isPublicPath("/auth/otg/other")).toBe(false);
  });

  // ODTÜ's CAS sends the browser back here before anyone is signed in.
  it("lets a signed-out visitor through ODTÜ's CAS callback and nothing next to it", () => {
    expect(isPublicPath("/login/odtu/callback")).toBe(true);
    expect(isPublicPath("/login/odtu/callback/other")).toBe(false);
    expect(isPublicPath("/login/odtu")).toBe(false);
  });
});
