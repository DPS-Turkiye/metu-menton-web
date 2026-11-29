import { expect, test, type APIRequestContext } from "@playwright/test";

import { UserRole } from "@/interfaces/session";
import { SIGNED_IN_HINT_COOKIE } from "@/lib/session-hint";

import { e2eEnv } from "./support/env";

const CLOSED_PAGES = ["/m/login", "/assistant", "/invite", "/auth/otg/start"];
const MISSING_PAGE = "/no-such-page";

/**
 * A signed-in visitor, as the proxy sees one: the first-party hint the browser writes when it signs in. The proxy
 * only routes on it; no request here reaches the backend.
 */
function signedInCookie(): string {
  return `${SIGNED_IN_HINT_COOKIE}=${UserRole.Mentee}`;
}

async function answer(
  request: APIRequestContext,
  path: string,
  cookie?: string,
) {
  const response = await request.get(path, {
    maxRedirects: 0,
    headers: cookie ? { Cookie: cookie } : {},
  });
  return {
    status: response.status(),
    location: response.headers().location ?? null,
  };
}

// The stack runs APP_EDITION=ODTU: Teknokent's screens and endpoints must look missing, ODTÜ's must be there.

test.describe("ODTU edition: pages", () => {
  // A closed page must look exactly like a page that doesn't exist. Signed out, both send the visitor to sign in
  // (the proxy runs again on its rewrite, which isn't public) without naming the closed page; signed in, both are 404.
  for (const path of CLOSED_PAGES) {
    test(`Teknokent page ${path} looks missing to a signed-out visitor`, async ({
      request,
    }) => {
      const closed = await answer(request, path);
      const missing = await answer(request, MISSING_PAGE);

      expect(closed.status).toBe(missing.status);
      expect(closed.location).toMatch(/^\/login\?next=/);
      expect(closed.location).not.toContain(encodeURIComponent(path));
    });

    test(`Teknokent page ${path} answers 404 to a signed-in visitor`, async ({
      request,
    }) => {
      const cookie = signedInCookie();

      expect((await answer(request, path, cookie)).status).toBe(404);
      expect((await answer(request, MISSING_PAGE, cookie)).status).toBe(404);
    });
  }

  test("the sign-in page is open, with e-mail sign-in", async ({ page }) => {
    const response = await page.goto("/login");

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("button", { name: "Giriş yap" })).toBeVisible();
  });

  test("sign-up is open in ODTU: the student form with an ODTÜ e-mail address", async ({
    page,
  }) => {
    const response = await page.goto("/signup");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "ODTÜ öğrenci kaydı" }),
    ).toBeVisible();
    await expect(page.getByLabel(/^Bölüm/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Kayıt ol" })).toBeDisabled();
  });

  for (const path of ["/student", "/academician"]) {
    test(`ODTÜ workspace ${path} exists and asks a visitor to sign in`, async ({
      page,
    }) => {
      await page.goto(path);

      await expect(page).toHaveURL(/\/login\?next=/);
    });
  }
});

test.describe("ODTU edition: backend", () => {
  test("is healthy", async ({ request }) => {
    const response = await request.get(`${e2eEnv.apiUrl}/api/health`);

    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ status: "UP" });
  });

  test("closes Teknokent's endpoints before any sign-in check", async ({
    request,
  }) => {
    expect(
      (await request.get(`${e2eEnv.apiUrl}/api/assistant/bots`)).status(),
    ).toBe(404);
    expect(
      (
        await request.post(`${e2eEnv.apiUrl}/api/auth/register/mentor`, {
          data: {},
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.post(`${e2eEnv.apiUrl}/api/auth/register/member`, {
          data: {},
        })
      ).status(),
    ).toBe(404);
  });

  test("serves ODTÜ's endpoints: the LTI key set publicly, the rest only to signed-in callers", async ({
    request,
  }) => {
    const keySet = await request.get(`${e2eEnv.apiUrl}/api/lti/jwks`);
    expect(keySet.status()).toBe(200);
    expect((await keySet.json()) as { keys: unknown[] }).toHaveProperty("keys");

    expect(
      (
        await request.get(`${e2eEnv.apiUrl}/api/peer-mentoring/categories`)
      ).status(),
    ).toBe(401);
  });
});
