import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";

import { requireSuccess } from "@/lib/client/api";
import { getPublicBackendUrl } from "@/lib/const";
import { currentFirebaseLogin, currentFirebaseUid } from "@/lib/firebase/auth";
import { REQUEST_TIMEOUT_MS, toTransportError } from "@/lib/http-client";
import { isLocale } from "@/lib/i18n";
import { isMarkedSignedOut } from "@/lib/session-signals";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    /** Already sent again once after starting a session; a second 401 is the answer. */
    sessionRetried?: boolean;
    /** The tab's Firebase login when the call was sent; only that login may start a session to send it again. */
    sentAsUid?: string | null;
  }
}

const SESSION_PATH = "/api/auth/session";

/**
 * Calls on the office-hours session (the Moodle launch's own cookie): their 401 means the launch has ended, so it
 * never starts a Menton session from the tab's Firebase sign-in and sends the call again.
 */
function onOfficeHoursSession(url: string | undefined) {
  return (
    url === "/api/office-hours/session" ||
    (url?.startsWith("/api/office-hours/users/") ?? false)
  );
}

/**
 * Calls the backend straight from the browser on the API's own session cookie (HttpOnly: this code never sees
 * it). The backend takes who is calling from that cookie alone, so nothing sent here names the caller; ids in a
 * path only say which of the caller's own things is meant, and the backend refuses any that are not theirs.
 *
 * A call answered 401 starts a session from the tab's Firebase sign-in and is sent once more, so a person who
 * signed in before sessions existed carries on without signing in again. Never after this browser signed out
 * (another tab's Firebase login would sign it back in), and never when the tab's login changed since the call was
 * sent (it would then run as someone else).
 */
export const backendHttp = axios.create({
  headers: { Accept: "application/json" },
  timeout: REQUEST_TIMEOUT_MS,
  validateStatus: () => true,
  withCredentials: true,
});

/**
 * The language the app shows (the page's `lang`). The backend writes its labels in the request's Accept-Language, and
 * the browser's own setting can differ from the app's: an English browser would get English labels on Turkish pages.
 */
function appLanguage() {
  if (typeof document === "undefined") return null;
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : null;
}

backendHttp.interceptors.request.use(async (config) => {
  config.baseURL = getPublicBackendUrl();
  const language = appLanguage();
  if (language && !config.headers.has("Accept-Language")) {
    config.headers.set("Accept-Language", language);
  }
  if (onOfficeHoursSession(config.url)) config.sessionRetried = true;
  if (!config.headers.has("Authorization") && config.sentAsUid === undefined) {
    config.sentAsUid = await currentFirebaseUid().catch(() => null);
  }
  return config;
});

backendHttp.interceptors.response.use(async (response: AxiosResponse) => {
  const config = response.config;
  if (
    response.status !== 401 ||
    config.sessionRetried ||
    config.headers.has("Authorization") ||
    !config.sentAsUid ||
    isMarkedSignedOut() ||
    (await resumeSession()) !== config.sentAsUid
  ) {
    return response;
  }
  config.sessionRetried = true;
  return backendHttp.request(config);
}, toTransportError);

/** Request options carrying a Firebase token the caller already has (onboarding, before any session exists). */
export function withToken(idToken?: string): AxiosRequestConfig | undefined {
  return idToken
    ? { headers: { Authorization: `Bearer ${idToken}` } }
    : undefined;
}

/**
 * Trades a Firebase sign-in for the API's session cookie. `remember` keeps the cookie after the browser closes,
 * as "beni hatırla" does for the sign-in. False when the backend refuses it.
 */
export async function startBackendSession(idToken: string, remember = false) {
  const response = await backendHttp.post(
    SESSION_PATH,
    { remember },
    withToken(idToken),
  );
  return response.status >= 200 && response.status < 300;
}

/**
 * Signing out: drops the API's session cookie. A failure is not reported, since the person can do nothing about
 * it; the signed-out mark, set before this, still keeps every tab from starting a new session.
 */
export async function endBackendSession() {
  await backendHttp.delete(SESSION_PATH).catch(() => undefined);
}

let resuming: Promise<string | null> | null = null;

/**
 * One session start for every call that hit a 401 at the same time. The Firebase uid the session was started for,
 * or null when none was.
 */
function resumeSession(): Promise<string | null> {
  resuming ??= (async () => {
    const login = await currentFirebaseLogin().catch(() => null);
    // Checked again here: a sign-out may have begun while the login was read.
    if (!login || isMarkedSignedOut()) return null;
    return (await startBackendSession(login.idToken)) ? login.uid : null;
  })().finally(() => {
    resuming = null;
  });
  return resuming;
}

let ownAccount: { uid: string; id: Promise<string> } | null = null;

/**
 * The signed-in person's account id, for paths that name their own things (/api/mentors/{id}/...). It is asked
 * of the backend once per Firebase login; a failed ask is not kept.
 */
export async function signedInUserId(idToken?: string): Promise<string> {
  const uid = await currentFirebaseUid();
  if (uid && ownAccount?.uid === uid) return ownAccount.id;

  const id = backendHttp
    .get<{ id: string }>("/api/auth/me", withToken(idToken))
    .then((response) => requireSuccess(response).id);
  if (uid) {
    const entry = { uid, id };
    ownAccount = entry;
    id.catch(() => {
      if (ownAccount === entry) ownAccount = null;
    });
  }
  return id;
}
