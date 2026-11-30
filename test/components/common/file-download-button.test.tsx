import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FileDownloadButton } from "@/components/common/file-download-button";
import { renderWithQueryClient } from "@test/test-utils";

function buttons(busyKey: string | null, onDownload = vi.fn()) {
  renderWithQueryClient(
    <>
      {["a", "b"].map((key) => (
        <FileDownloadButton
          key={key}
          fileKey={key}
          busyKey={busyKey}
          onDownload={() => onDownload(key)}
        >
          {`${key}.pdf`}
        </FileDownloadButton>
      ))}
    </>,
  );
  return onDownload;
}

describe("FileDownloadButton", () => {
  it("downloads when no file is on its way", async () => {
    const onDownload = buttons(null);
    await userEvent.click(screen.getByRole("button", { name: "a.pdf" }));
    expect(onDownload).toHaveBeenCalledExactlyOnceWith("a");
    expect(screen.queryByText("İndiriliyor…")).not.toBeInTheDocument();
  });

  it("marks only its own file as busy and turns the others off meanwhile", async () => {
    const onDownload = buttons("a");
    const own = screen.getByRole("button", { name: "a.pdf" });
    const other = screen.getByRole("button", { name: "b.pdf" });
    expect(own).toHaveAttribute("aria-busy", "true");
    expect(other).toHaveAttribute("aria-busy", "false");
    expect(screen.getAllByText("İndiriliyor…")).toHaveLength(1);
    for (const button of [own, other]) {
      expect(button).toHaveAttribute("aria-disabled", "true");
      await userEvent.click(button);
    }
    expect(onDownload).not.toHaveBeenCalled();
  });
});
