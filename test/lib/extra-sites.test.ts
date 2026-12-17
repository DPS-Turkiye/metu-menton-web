import { describe, expect, it } from "vitest";

import { parseExtraSites, realtimeUrlOn, urlOrigin } from "@/lib/extra-sites";

describe("parseExtraSites", () => {
  it("pairs each second site name with its own API, by origin", () => {
    const sites = parseExtraSites(
      " https://second.example/=https://api.second.example/ , https://third.example=https://api.third.example:8443",
    );

    expect([...sites]).toEqual([
      ["https://second.example", "https://api.second.example"],
      ["https://third.example", "https://api.third.example:8443"],
    ]);
  });

  it("is empty when nothing is configured", () => {
    expect(parseExtraSites(undefined).size).toBe(0);
    expect(parseExtraSites("").size).toBe(0);
  });

  it("skips entries that are not exactly two absolute URLs", () => {
    const sites = parseExtraSites(
      "https://only-site.example,=https://api.example,https://a.example=https://b.example=https://c.example,not a url=https://api.example,https://ok.example=https://api.ok.example",
    );

    expect([...sites]).toEqual([
      ["https://ok.example", "https://api.ok.example"],
    ]);
  });
});

describe("urlOrigin", () => {
  it("keeps the scheme, host and port of an absolute URL", () => {
    expect(urlOrigin(" https://api.example:8443/path?q=1 ")).toBe(
      "https://api.example:8443",
    );
  });

  it("is null for blank, relative and opaque URLs", () => {
    expect(urlOrigin(undefined)).toBeNull();
    expect(urlOrigin("  ")).toBeNull();
    expect(urlOrigin("/api")).toBeNull();
    expect(urlOrigin("data:text/plain,hi")).toBeNull();
  });
});

describe("realtimeUrlOn", () => {
  it("moves the realtime URL onto an HTTPS API host as wss, keeping its path", () => {
    expect(
      realtimeUrlOn("wss://api.main.example/ws", "https://api.second.example"),
    ).toBe("wss://api.second.example/ws");
  });

  it("uses plain ws for a plain-HTTP API, port included", () => {
    expect(
      realtimeUrlOn("ws://localhost:8080/ws", "http://127.0.0.1:8097"),
    ).toBe("ws://127.0.0.1:8097/ws");
  });
});
