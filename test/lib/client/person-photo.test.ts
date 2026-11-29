import { expect, it } from "vitest";

import { personPhotoPath } from "@/lib/client/person-photo";
import { getPublicBackendUrl } from "@/lib/const";

it("asks the API's own host for the photo, encoding the person's id", () => {
  expect(personPhotoPath("person/1")).toBe(
    `${getPublicBackendUrl()}/api/users/person%2F1/photo`,
  );
});
