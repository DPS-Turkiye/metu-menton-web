import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { InfoTip } from "@/components/ia/info-tip";

describe("InfoTip", () => {
  it("describes its button with the note, opens on tap and closes on Escape", async () => {
    const user = userEvent.setup();
    render(<InfoTip label="Örnek işler">Sosyal medya içerikleri</InfoTip>);
    const button = screen.getByRole("button", { name: "Örnek işler" });
    const note = screen.getByRole("tooltip", { hidden: true });

    expect(button).toHaveAccessibleDescription("Sosyal medya içerikleri");
    expect(note).toHaveClass("hidden");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(note).toHaveClass("block");
    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(note.className).not.toMatch(/group-hover/);
  });

  it("opens on hover and keyboard focus through the group's styles", () => {
    render(<InfoTip label="Örnek işler">Not</InfoTip>);
    const note = screen.getByRole("tooltip", { hidden: true });
    expect(note).toHaveClass(
      "group-hover:block",
      "group-has-focus-visible:block",
    );
  });
});
