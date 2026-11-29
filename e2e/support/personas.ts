import { expect, type Locator, type Page } from "@playwright/test";

import { asPerson } from "./backend";

/**
 * The dev persona login's people (metu-menton-backend `dev/odtu-personas.json`). The stub only runs with
 * INSTITUTION_LOGIN_DEV_STUB on a dev profile, so these exist in E2E_MODE=flows only.
 */
export const Persona = {
  /** Student, advisee of Ahmet Öztürk. */
  AyseYilmaz: "Ayşe Yılmaz",
  /** Academic, CENG; Ayşe's advisor. */
  AhmetOzturk: "Ahmet Öztürk",
  /** İŞKUR student, no badge yet. */
  MehmetKaya: "Mehmet Kaya",
  /** İŞKUR student. */
  ZeynepDemir: "Zeynep Demir",
} as const;

/** A persona, by the full name the picker shows. */
export type Persona = (typeof Persona)[keyof typeof Persona];

/** Each test is a fresh browser, so the first-visit product tour comes up again; skip it like a user would. */
async function skipTours(page: Page) {
  await page.addLocatorHandler(
    page.getByRole("button", { name: "Şimdilik Atla" }),
    async (skip) => {
      await skip.click();
    },
  );
}

/**
 * Starts a person's turn from a clean browser, as signing out leaves it: no cookies (the site's hint and the API's
 * session), and no stored sign-in (Firebase keeps its login in IndexedDB, the app its sign-in markers in storage).
 * Clearing cookies alone would leave the last person's Firebase login behind, which a real person never switches
 * from without signing out.
 */
async function freshBrowser(page: Page) {
  // The site's health check: same origin, so the same storage, and no app code that could resume a session.
  await page.goto("/api/health");
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
    const databases = await indexedDB.databases();
    await Promise.all(
      databases.map(
        ({ name }) =>
          new Promise<void>((resolve) => {
            if (!name) {
              resolve();
              return;
            }
            const request = indexedDB.deleteDatabase(name);
            request.onsuccess = () => resolve();
            request.onerror = () => resolve();
            request.onblocked = () => resolve();
          }),
      ),
    );
  });
  await page.context().clearCookies();
}

/** Signs in through "ODTÜ Hesabıyla Giriş Yap" and the persona picker, the way a developer does by hand. */
export async function signInAs(page: Page, persona: Persona) {
  await skipTours(page);
  await freshBrowser(page);
  await page.goto("/login");
  await page.getByRole("button", { name: "ODTÜ Hesabıyla Giriş Yap" }).click();
  await expect(page).toHaveURL(/\/login\/odtu\/dev/);
  await page.getByRole("button", { name: new RegExp(persona) }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });
}

/** The signed-in person's Menton id, as the API's session reports it. */
export async function currentUserId(page: Page): Promise<string> {
  const account = await asPerson<{ id: string }>(page, "GET", "/api/auth/me");
  return account.id;
}

/** The E2E staff logins e2e/stack.sh makes in the Firebase test project (E2E_MODE=flows). */
export const Staff = {
  Admin: "ADMIN",
  Coordinator: "COORDINATOR",
} as const;

export type Staff = (typeof Staff)[keyof typeof Staff];

/** Signs a staff member in with e-mail and password on the login page (open on ODTÜ since student sign-up). */
export async function signInAsStaff(page: Page, staff: Staff) {
  const email = process.env[`E2E_${staff}_EMAIL`];
  const password = process.env[`E2E_${staff}_PASSWORD`];
  expect(
    Boolean(email && password),
    `E2E_${staff}_EMAIL/_PASSWORD come from e2e/.stack/web.env`,
  ).toBe(true);
  await skipTours(page);
  await freshBrowser(page);
  await page.goto("/login");
  await page.getByLabel("E-posta").fill(email ?? "");
  await typeUnreported(page.getByLabel("Şifre"), password ?? "");
  await page.getByRole("button", { name: "Giriş yap", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });
}

/**
 * Puts a secret into a React-controlled input without `fill`: the HTML report titles a fill step with its value,
 * and a failed run's report is a public artifact. The value goes in as an evaluate argument, which no step title
 * shows (traces, which would, are off).
 */
async function typeUnreported(input: Locator, value: string) {
  await input.evaluate((element, secret) => {
    const field = element as HTMLInputElement;
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    );
    // React tracks the value through the prototype's setter; setting `field.value` would be ignored.
    descriptor?.set?.call(field, secret);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}
