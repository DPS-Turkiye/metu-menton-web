import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";

import { ClientErrorCode } from "@/lib/client/api";
import { toTransportError } from "@/lib/http-client";
import { clientTextsIn } from "@test/client-texts";

describe("toTransportError", () => {
  it("says the request timed out", () => {
    expect(() =>
      toTransportError(new AxiosError("timeout", AxiosError.ECONNABORTED)),
    ).toThrow(
      expect.objectContaining({
        code: ClientErrorCode.Timeout,
        message:
          "İstek zaman aşımına uğradı. Bağlantını kontrol edip tekrar dene.",
      }),
    );
  });

  it("says the server could not be reached, in the language of the app", () => {
    clientTextsIn("en");

    expect(() =>
      toTransportError(new AxiosError("network", AxiosError.ERR_NETWORK)),
    ).toThrow(
      expect.objectContaining({
        code: ClientErrorCode.Network,
        message:
          "The server could not be reached. Check your connection and try again.",
      }),
    );
  });

  it("passes any other error on as it is", () => {
    const error = new Error("boom");

    expect(() => toTransportError(error)).toThrow(error);
  });
});
