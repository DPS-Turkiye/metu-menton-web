/**
 * Other names one deployment's site answers to, each with an API name of its own, from NEXT_PUBLIC_EXTRA_SITES:
 * `https://<site>=https://<api>`, comma-separated. The API's session cookie is SameSite=Lax, so a page only signs
 * in against an API on its own site: a page opened on a second name has to call that name's API, not the main one.
 * Entries that are not two valid URLs are skipped.
 */
export function parseExtraSites(
  value: string | undefined,
): ReadonlyMap<string, string> {
  const sites = new Map<string, string>();
  for (const entry of (value ?? "").split(",")) {
    const parts = entry.split("=").map((part) => part.trim());
    if (parts.length !== 2) continue;
    const site = urlOrigin(parts[0]);
    const api = urlOrigin(parts[1]);
    if (site && api) sites.set(site, api);
  }
  return sites;
}

/** The origin of an absolute URL, or null for anything else (blank, relative, opaque). */
export function urlOrigin(url: string | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    const { origin } = new URL(url.trim());
    return origin === "null" ? null : origin;
  } catch {
    return null;
  }
}

/** The configured realtime URL moved onto another API host, keeping its path: wss for an HTTPS API, ws otherwise. */
export function realtimeUrlOn(realtimeUrl: string, apiOrigin: string): string {
  const api = new URL(apiOrigin);
  const url = new URL(realtimeUrl);
  url.protocol = api.protocol === "https:" ? "wss:" : "ws:";
  url.host = api.host;
  return url.toString();
}
