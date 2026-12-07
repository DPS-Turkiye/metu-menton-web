import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { TimeField } from "@/components/iskur/time-field";

function Harness({
  initial,
  onReport,
}: {
  initial: string;
  onReport: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <TimeField
        value={value}
        onChange={(next) => {
          onReport(next);
          setValue(next);
        }}
        label="Başlangıç"
        placeholder="ss:dd"
        className=""
      />
      <button type="button" onClick={() => setValue("13:30")}>
        Taslağı yükle
      </button>
    </>
  );
}

describe("TimeField", () => {
  it("hands up a 24-hour time once it is one, and nothing while it is unfinished", async () => {
    const onReport = vi.fn();
    const user = userEvent.setup();
    render(<Harness initial="" onReport={onReport} />);
    const field = screen.getByLabelText("Başlangıç");

    await user.type(field, "17");
    expect(onReport).toHaveBeenLastCalledWith("17:00");
    await user.type(field, "4");
    expect(field).toHaveValue("17:4");
    expect(onReport).toHaveBeenLastCalledWith("");
    await user.type(field, "5");
    expect(field).toHaveValue("17:45");
    expect(onReport).toHaveBeenLastCalledWith("17:45");
  });

  it("does not turn a mistyped 24:00 into 02:40", async () => {
    const onReport = vi.fn();
    const user = userEvent.setup();
    render(<Harness initial="" onReport={onReport} />);
    const field = screen.getByLabelText("Başlangıç");

    await user.type(field, "2400");
    expect(field).toHaveValue("24:00");
    expect(onReport).toHaveBeenLastCalledWith("");
  });

  it("keeps a half-typed time on screen, and takes a value set from outside", async () => {
    const user = userEvent.setup();
    render(<Harness initial="09:00" onReport={vi.fn()} />);
    const field = screen.getByLabelText("Başlangıç");

    await user.clear(field);
    await user.type(field, "8");
    await user.tab();
    expect(field).toHaveValue("08:00");
    await user.click(screen.getByRole("button", { name: "Taslağı yükle" }));
    expect(field).toHaveValue("13:30");
  });
});
