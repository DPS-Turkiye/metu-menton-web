# Calling the backend

The browser calls the Spring backend (`NEXT_PUBLIC_BACKEND_URL`) itself. Nothing sits
in between: this app holds no session and no backend credential.

A deployment can answer to a second site name with an API name of its own (`NEXT_PUBLIC_EXTRA_SITES`,
`https://<site>=https://<api>`). The session cookie is SameSite=Lax, so a page opened on the second name calls that
name's API: `getPublicBackendUrl()` and `getRealtimeUrl()` pick it by the page's own origin, and the CSP allows it.

## Signing in and the session

1. Firebase signs the person in, in the browser.
2. The Firebase ID token is traded once for the API's own session: `startBackendSession(idToken, remember)`
   (`src/lib/client/backend-http.ts`) posts to `/api/auth/session` with the token as a bearer.
3. The backend answers with an HttpOnly session cookie on its own host. Every later call sends it
   (`withCredentials`); this code never sees it.
4. The backend takes the caller from that cookie alone. Nothing the browser sends names the caller: there is no
   `actorId`, and an id in a path or body only says which of the caller's own things is meant. The backend refuses
   any it may not touch.

`readSession()` (`src/lib/client/session.ts`) reads the account from `/api/auth/me`; `useSession()` and
`useAppSession()` (`src/components/providers/session-provider.tsx`) give it to components. A first-party cookie
(`src/lib/session-hint.ts`) tells `src/proxy.ts` that the browser looks signed in; it only picks which page loads
first and is never trusted for access.

## Writing a call

One function per endpoint in `src/lib/client/<area>.ts`, through `backendHttp` and `requireSuccess`:

```ts
export async function declineMeetingProposal(id: string, reason: string) {
  return requireSuccess(
    await backendHttp.post<MeetingProposal>(
      `/api/meeting-proposals/${encodeURIComponent(id)}/decline`,
      {
        reason: reason.trim() || null,
      },
    ),
  );
}
```

- `backendHttp` never throws on an HTTP status; `requireSuccess` returns `data` on 2xx and otherwise throws a
  `ClientApiError` with the backend's message, code and field errors. A 401 starts a session from the tab's
  Firebase sign-in and sends the call once more.
- `signedInUserId()` gives the caller's own account id when a path needs it (`/api/mentors/{own id}/…`). Never use
  it, or anything else the browser knows, for an access decision: the backend makes those.
- `withToken(idToken)` is only for onboarding calls made before a session exists.
- A file download: `backendHttp` with `responseType: "blob"`, and the browser saves it.
- Reshaping a response, or combining calls, goes in the client module or in a pure `src/lib` function with a test.

Tests mock the module with
`vi.mock("@/lib/client/backend-http", async () => (await import("@test/mocks/backend-http")).backendHttpMock())`
and check each call with `itSendsEachClientCall(calls, backendHttp)` from `@test/fixtures/client-calls`.

## This app's own routes

Only three route handlers remain, and `test/app/api/routes.test.ts` keeps it that way. Neither reads a session or sends
a credential.

- `src/app/api/health`: the frontend's health check; it asks the backend's `/api/health`.
- `src/app/api/office-hours/calendar/[token]`: an Office Hours calendar link (FR-OH-23), which Moodle fetches from
  its own server, signed out. It checks the token's shape, limits each address, and asks the backend's public
  `/api/office-hours/calendar-feeds/{token}` (`src/lib/api/office-hours-calendar.ts`); the token is the only proof.
  The link itself is made in the browser, from the token the backend hands the office-hours session's person.
- `src/app/api/email-center/unsubscribe`: the one-click unsubscribe of RFC 8058. A mail's `List-Unsubscribe` header
  names this site, and a mailbox provider posts to it from its own servers, signed out. It checks the token's shape,
  limits each address, and posts to the backend's public `/api/email-center/unsubscribe`
  (`src/lib/api/mail-unsubscribe.ts`); the token is the only proof. The `/unsubscribe` page that a mail's footer
  link opens calls the backend from the browser, like any other page.
  Do not add another route that calls the backend for a signed-in person: call the backend from the browser instead.
