import { expect, type Page } from "@playwright/test";

import { e2eEnv } from "./env";

/**
 * Setting a scene through the backend as the person signed in on `page`: the call runs in that page, so it carries
 * the API's own session cookie and the app's Origin, as the screens' calls do. Nothing names who is acting.
 * Only for preconditions; what a spec checks goes through the screens.
 */
export async function asPerson<T>(
  page: Page,
  method: "GET" | "POST" | "PUT",
  path: string,
  data?: unknown,
): Promise<T> {
  const answer = await page.evaluate(
    async ({ url, method, body }) => {
      const response = await fetch(url, {
        method,
        credentials: "include",
        headers: body === null ? {} : { "Content-Type": "application/json" },
        body,
      });
      return {
        ok: response.ok,
        status: response.status,
        text: await response.text(),
      };
    },
    {
      url: `${e2eEnv.apiUrl}${path}`,
      method,
      body: data === undefined ? null : JSON.stringify(data),
    },
  );
  // The backend's error JSON says which rule refused the call; it carries no secrets.
  expect(
    answer.ok,
    `${method} ${path} answered ${answer.status}: ${answer.text}`,
  ).toBe(true);
  return (answer.text === "" ? undefined : JSON.parse(answer.text)) as T;
}
