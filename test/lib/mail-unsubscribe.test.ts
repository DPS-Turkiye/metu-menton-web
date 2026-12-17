import { describe, expect, it } from "vitest";

import { unsubscribeToken } from "@/lib/mail-unsubscribe";

const TOKEN = `20000000-0000-4000-8000-000000000001.${"a".repeat(42)}_`;

describe("unsubscribeToken", () => {
  it("keeps a token as the backend writes it", () => {
    expect(unsubscribeToken(TOKEN)).toBe(TOKEN);
  });

  it("refuses anything else", () => {
    expect(unsubscribeToken(null)).toBeNull();
    expect(unsubscribeToken(undefined)).toBeNull();
    expect(unsubscribeToken("")).toBeNull();
    expect(unsubscribeToken(TOKEN.slice(0, -1))).toBeNull();
    expect(unsubscribeToken(`${TOKEN}a`)).toBeNull();
    expect(unsubscribeToken(TOKEN.replace("20000000", "2000000A"))).toBeNull();
    expect(unsubscribeToken(TOKEN.replace(".", "/"))).toBeNull();
    expect(unsubscribeToken(`${TOKEN}\n`)).toBeNull();
  });
});
