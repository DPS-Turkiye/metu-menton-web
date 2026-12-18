/** An unsubscribe token as the backend writes it: the account id, a dot and a 43-character base64url HMAC. */
const UNSUBSCRIBE_TOKEN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_-]{43}$/;

/** The token from a mail's unsubscribe link, or null for anything that cannot be one. */
export function unsubscribeToken(value: string | null | undefined) {
  return value && UNSUBSCRIBE_TOKEN.test(value) ? value : null;
}
