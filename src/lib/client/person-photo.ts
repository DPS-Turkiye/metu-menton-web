import { getPublicBackendUrl } from "@/lib/const";

/**
 * A person's avatar photo on the API's own host; the `<img>` carries the API's session cookie (same site), and the
 * backend decides who sees whose. The initials stand in when there is none to show, or none this viewer may see.
 */
export function personPhotoPath(personId: string) {
  return `${getPublicBackendUrl()}/api/users/${encodeURIComponent(personId)}/photo`;
}
