import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  IskurDayCountsLine,
  IskurDayList,
  IskurQueueStatusBadge,
} from "@/components/student/iskur/day-log";
import {
  IskurReportFrequency,
  IskurWeekStatus,
  type IskurLeaderQueueRow,
} from "@/interfaces/iskur-weeks";
import { createIskurWorkDay } from "@test/fixtures/iskur-weeks";

describe("IskurDayCountsLine", () => {
  it("names only the counts that say something, and nothing in a weekly program", () => {
    const { container, rerender } = render(
      <IskurDayCountsLine
        counts={{ sent: 3, waiting: 1, approved: 2, missed: 1 }}
      />,
    );
    expect(container).toHaveTextContent(
      "3 gün gönderildi · 1 gün onay bekliyor · 2 gün onaylandı · 1 gün gönderilmedi",
    );
    rerender(
      <IskurDayCountsLine
        counts={{ sent: 0, waiting: 0, approved: 0, missed: 0 }}
      />,
    );
    expect(container).toHaveTextContent(/^Gönderilen gün yok$/);
    rerender(
      <IskurDayCountsLine
        counts={{ sent: 0, waiting: 0, approved: 0, missed: 2 }}
        missedDays={["2026-11-16", "2026-11-18"]}
      />,
    );
    expect(
      screen.getByText("Gönderilmeyen: Pzt · 16 Kasım, Çar · 18 Kasım"),
    ).toBeInTheDocument();
    rerender(<IskurDayCountsLine counts={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("IskurDayList", () => {
  it("shows a day's time and the intern's objection, and an empty week", () => {
    const { rerender } = render(
      <IskurDayList
        frequency={IskurReportFrequency.Daily}
        days={[
          createIskurWorkDay({
            objection: { text: "Süre doğru", at: "2026-11-18T10:00:00Z" },
          }),
        ]}
      />,
    );
    expect(screen.getByText("Sal · 17 Kasım")).toBeInTheDocument();
    expect(screen.getByText("5 sa 40 dk")).toBeInTheDocument();
    expect(screen.getByText("İtiraz: Süre doğru")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    rerender(<IskurDayList frequency={IskurReportFrequency.Daily} days={[]} />);
    expect(screen.getByText("Bu hafta kayıtlı gün yok.")).toBeInTheDocument();
  });
});

describe("IskurQueueStatusBadge", () => {
  const row: IskurLeaderQueueRow = {
    userId: "member-1",
    fullName: "Mert Demir",
    weekId: null,
    status: null,
    submittedAt: null,
    teamMinutes: 0,
    mentoringMinutes: 0,
    days: { sent: 0, waiting: 0, approved: 0, missed: 2 },
    missedDays: ["2026-11-16", "2026-11-18"],
  };

  it.each([
    ["Gönderilmedi", row],
    ["Başlamadı", { ...row, days: null }],
    ["Onay bekliyor", { ...row, status: IskurWeekStatus.Submitted }],
  ])("reads %s", (label, given) => {
    render(<IskurQueueStatusBadge row={given} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
