import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ManagementSummaryButton } from "@/components/coordinator/management-summary-button";
import { renderWithQueryClient } from "@test/test-utils";

const autumn = { id: "program-1", name: "2026 Güz" };
const summer = { id: "program-2", name: "2026 Yaz" };

describe("ManagementSummaryButton", () => {
  it("opens the only running program's report", () => {
    renderWithQueryClient(
      <ManagementSummaryButton
        programs={[autumn]}
        listHref="/admin/programs"
      />,
    );
    expect(screen.getByRole("link", { name: "Yönetim özeti" })).toHaveAttribute(
      "href",
      "/admin/programs/program-1/report",
    );
  });

  it("lets the person pick when several run", async () => {
    renderWithQueryClient(
      <ManagementSummaryButton
        programs={[autumn, summer]}
        listHref="/coordinator/programs"
      />,
    );
    await userEvent.click(screen.getByText("Yönetim özeti"));
    expect(screen.getByText("Hangi programın özeti?")).toBeVisible();
    expect(screen.getByRole("link", { name: "2026 Yaz" })).toHaveAttribute(
      "href",
      "/coordinator/programs/program-2/report",
    );
  });

  it("is not there when no program runs", () => {
    renderWithQueryClient(
      <ManagementSummaryButton programs={[]} listHref="/admin/programs" />,
    );
    expect(screen.queryByText("Yönetim özeti")).not.toBeInTheDocument();
  });
});
