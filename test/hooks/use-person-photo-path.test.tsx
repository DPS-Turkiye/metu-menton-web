import { renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PersonPhotoAvatar } from "@/components/common/person-photo-avatar";
import { usePersonPhotoPath } from "@/hooks/use-person-photo-path";

const PERSON_ID = "00000000-0000-4000-8000-000000000805";

describe("usePersonPhotoPath", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("puts the photo on the API paired with the page's own site name", () => {
    // The test page runs on jsdom's http://localhost:9.
    vi.stubEnv(
      "NEXT_PUBLIC_EXTRA_SITES",
      "http://localhost:9=https://api.second.example",
    );

    const { result } = renderHook(() => usePersonPhotoPath(PERSON_ID));

    expect(result.current).toBe(
      `https://api.second.example/api/users/${PERSON_ID}/photo`,
    );
  });

  it("renders no photo address on the server, where the site name is unknown", () => {
    const html = renderToString(
      <PersonPhotoAvatar personId={PERSON_ID} initials="AY" className="" />,
    );

    expect(html).toContain("AY");
    expect(html).not.toContain("<img");
  });
});
