import { NextResponse, type NextRequest } from "next/server";

import { Edition } from "@/interfaces/edition";
import { EDITION_CLOSED_PATH, isPathOpenIn, parseEdition } from "@/lib/edition";
import {
  hasMobileApp,
  isMobilePath,
  isPhoneUserAgent,
  MOBILE_HOME,
  MOBILE_LOGIN,
  PHONE_ENTRY_PATHS,
  PREFER_WEB_COOKIE,
  PREFER_WEB_PARAM,
} from "@/lib/mobile";
import { OTG_FAILURE_PARAM, otgLoginFailure } from "@/lib/otg-login";
import { isPublicPath, loginPathFor, safeNextPath } from "@/lib/public-paths";
import { SIGNED_IN_HINT_COOKIE, signedInHintRole } from "@/lib/session-hint";

/** The Next.js session cookie from before the API had its own session; see signedInBeforeHints. */
const LEGACY_SESSION_COOKIE = "teknokent_session";

/** Signing in again while already signed in is never what the visitor wants. */
const SIGNED_OUT_ONLY_PATHS = new Set(["/login", "/signup", MOBILE_LOGIN]);

const PREFER_WEB_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/**
 * The phone login a signed-out phone is sent to from /login. Only a known OTG failure is carried over, so the
 * phone login can still say why OTG sign-in did not start; nothing else from the query is passed on.
 */
function phoneLoginPath(searchParams: URLSearchParams) {
  const failure = otgLoginFailure(searchParams.get(OTG_FAILURE_PARAM));
  return failure
    ? `${MOBILE_LOGIN}?${new URLSearchParams({ [OTG_FAILURE_PARAM]: failure })}`
    : MOBILE_LOGIN;
}

/**
 * Only a page load the visitor made may switch a phone to the web pages. Next.js
 * prefetches with fetch() (Sec-Fetch-Dest: empty) and deletes its own prefetch
 * headers before the proxy runs, so they cannot be checked here. Browsers that
 * send no Sec-Fetch-Dest are treated as page loads.
 */
function isPageLoad(request: NextRequest) {
  return (request.headers.get("sec-fetch-dest") ?? "document") === "document";
}

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Before the session checks, so the other edition's pages look missing to everyone, signed in or not.
  const edition = parseEdition(process.env.APP_EDITION);
  if (!isPathOpenIn(edition, pathname)) {
    return NextResponse.rewrite(new URL(EDITION_CLOSED_PATH, request.url));
  }

  // Only the browser's hint (lib/session-hint): the API's session cookie lives on the API's host, out of sight.
  // It picks which page loads first and nothing else; the page and every backend call check the real session.
  const hint = request.cookies.get(SIGNED_IN_HINT_COOKIE)?.value;
  const role = signedInHintRole(hint);
  const signedIn = role !== null;
  // People signed in before the API had its own session still carry the old Next.js session cookie and no hint.
  // Let their page load: it resumes the API session from their Firebase sign-in and writes the hint, or sends
  // them to log in. Remove once that cookie (12 h at most) can no longer be around.
  const signedInBeforeHints =
    !signedIn && request.cookies.has(LEGACY_SESSION_COOKIE);
  const mobile = isMobilePath(pathname);
  const asksForWeb = searchParams.get(PREFER_WEB_PARAM) === "1";
  const savesWebChoice = asksForWeb && isPageLoad(request);
  const prefersWeb =
    asksForWeb || request.cookies.get(PREFER_WEB_COOKIE)?.value === "1";

  const respond = (response: NextResponse) => {
    if (hint !== undefined && !signedIn) {
      response.cookies.delete(SIGNED_IN_HINT_COOKIE);
    }
    if (signedIn && request.cookies.has(LEGACY_SESSION_COOKIE)) {
      response.cookies.delete(LEGACY_SESSION_COOKIE);
    }
    if (savesWebChoice) {
      response.cookies.set(PREFER_WEB_COOKIE, "1", {
        path: "/",
        sameSite: "lax",
        maxAge: PREFER_WEB_MAX_AGE_SECONDS,
      });
    } else if (mobile) {
      response.cookies.delete(PREFER_WEB_COOKIE);
    }
    return response;
  };
  const redirect = (path: string) =>
    respond(NextResponse.redirect(new URL(path, request.url)));

  // The phone app is Teknokent's alone, so the ODTÜ deployment never sends a phone there.
  const phoneUser =
    edition === Edition.Teknokent && (!signedIn || hasMobileApp(role));
  // A visitor who is not signed in came for the landing page; its sign-in button leads to the phone login.
  const landsOnPhonePage =
    PHONE_ENTRY_PATHS.has(pathname) && (signedIn || pathname !== "/");
  if (
    landsOnPhonePage &&
    !prefersWeb &&
    phoneUser &&
    isPhoneUserAgent(request.headers.get("user-agent"))
  ) {
    return redirect(signedIn ? MOBILE_HOME : phoneLoginPath(searchParams));
  }

  if (signedIn && SIGNED_OUT_ONLY_PATHS.has(pathname)) {
    // /workspace resolves the role and forwards on, so the destination need not
    // be worked out here.
    const next = safeNextPath(searchParams.get("next"));
    return redirect(next ?? (mobile ? MOBILE_HOME : "/workspace"));
  }

  if (isPublicPath(pathname)) {
    return respond(NextResponse.next());
  }

  if (!signedIn && !signedInBeforeHints) {
    return redirect(loginPathFor(pathname));
  }

  if (mobile && !phoneUser) {
    return redirect(`/workspace?${PREFER_WEB_PARAM}=1`);
  }

  return respond(NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/|.*\\..*).*)"],
};
