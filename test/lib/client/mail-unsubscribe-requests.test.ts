import { beforeEach, describe, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import { unsubscribeFromEmail } from "@/lib/client/mail-unsubscribe";
import { itSendsEachClientCall } from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

describe("the unsubscribe page's call, signed out", () => {
  beforeEach(() => vi.clearAllMocks());

  itSendsEachClientCall(
    [
      {
        title: "unsubscribeFromEmail posts the link's token",
        call: () => unsubscribeFromEmail("the-token"),
        method: "post",
        args: [
          "/api/email-center/unsubscribe",
          undefined,
          { params: { token: "the-token" } },
        ],
        returnsNothing: true,
      },
    ],
    backendHttp,
  );
});
