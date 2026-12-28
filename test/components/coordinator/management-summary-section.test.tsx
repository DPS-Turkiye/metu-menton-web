import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ManagementSummarySection } from "@/components/coordinator/management-summary-section";
import { IskurSummaryAccess } from "@/interfaces/program-report";
import {
  downloadDetailList,
  downloadManagementSummary,
  getManagementSummary,
} from "@/lib/client/program-report";
import { useToastStore } from "@/stores/toast-store";
import {
  managementSummary,
  summaryIskur,
  summaryPeer,
  summaryPeriod,
} from "@test/fixtures/management-summary";
import { freezeDate, InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-report", () => ({
  downloadDetailList: vi.fn(),
  downloadManagementSummary: vi.fn(),
  getManagementSummary: vi.fn(),
}));

const program = {
  id: "program-1",
  startDate: "2026-10-05",
  endDate: "2027-01-20",
};

/** The tile with this name: its number, details and change. */
async function tile(name: string) {
  const terms = await screen.findAllByRole("term");
  const term = terms.find((item) => item.textContent === name);
  if (!term?.parentElement) throw new Error(`no tile ${name}`);
  return term.parentElement;
}

function show() {
  renderWithQueryClient(<ManagementSummarySection program={program} />);
}

describe("ManagementSummarySection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    freezeDate("2026-12-25T09:00:00Z");
    vi.mocked(getManagementSummary).mockResolvedValue(managementSummary());
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens on the current month and says what it counts and compares with", async () => {
    show();
    expect(
      await screen.findByText(/1 – 25 Aralık 2026|1–25 Aralık 2026/),
    ).toHaveTextContent("Dönem sürüyor");
    expect(getManagementSummary).toHaveBeenCalledWith("program-1", {
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(screen.getByLabelText("Dönem")).toHaveDisplayValue("Aralık 2026");
    expect(screen.getByText(/^Karşılaştırılan:/)).toHaveTextContent(
      "Kasım 2026",
    );
  });

  it("writes each number with its change in words", async () => {
    show();
    expect(await tile("Aktif öğrenci")).toHaveTextContent("313 arttı");
    expect(await tile("Yapılan görüşme")).toHaveTextContent("242 azaldı");
    expect(await tile("Görüşme saati")).toHaveTextContent("18,51,5 azaldı");
    expect(await tile("Aktif eşleşme")).toHaveTextContent("Değişmedi");
    expect(await tile("Kayıtlı öğrenci")).toHaveTextContent(
      "Karşılaştırma yok",
    );
    const attendance = await tile("Haftalık yoklama");
    expect(attendance).toHaveTextContent("%75");
    expect(attendance).toHaveTextContent("Beklenen 80 yoklamadan 60 tanesi");
    expect(attendance).toHaveTextContent("5 puan arttı");
  });

  it("lists topics, one line for sessions without one, and tasks by team", async () => {
    show();
    const topics = await screen.findByRole("table", {
      name: "Konulara göre görüşmeler",
    });
    expect(within(topics).getAllByRole("row")).toHaveLength(10);
    expect(
      within(topics).getByRole("row", { name: "Akademik Gelişim 20 15,5" }),
    ).toBeInTheDocument();
    expect(
      within(topics).getByRole("row", { name: "Konu yok 4 3" }),
    ).toBeInTheDocument();
    const tasks = screen.getByRole("table", { name: "Ekiplere göre görevler" });
    expect(
      within(tasks).getByRole("row", { name: "Tasarım 6 3 1" }),
    ).toBeInTheDocument();
  });

  it("asks for the whole semester, compared with the program before", async () => {
    show();
    await screen.findByText("Akran mentörlüğü");
    vi.mocked(getManagementSummary).mockResolvedValue(
      managementSummary({
        previous: summaryPeriod({
          programId: "program-0",
          programName: "2026 Bahar",
          from: "2026-02-10",
          to: "2026-05-02",
          countedTo: "2026-05-02",
        }),
      }),
    );
    await userEvent.selectOptions(screen.getByLabelText("Dönem"), "Tüm dönem");
    expect(await screen.findByText(/2026 Bahar/)).toBeInTheDocument();
    expect(getManagementSummary).toHaveBeenLastCalledWith("program-1", {
      from: "2026-10-05",
      to: "2027-01-20",
    });
  });

  it("says Veri yok for a number that is not known", async () => {
    vi.mocked(getManagementSummary).mockResolvedValue(
      managementSummary({
        previous: null,
        period: summaryPeriod({
          peer: summaryPeer({
            rating: { average: null, ratedSessions: 2, heldSessions: 24 },
            attendance: { checkIns: 60, expected: null, rate: null },
          }),
          iskur: summaryIskur({ hours: null, logs: null, tasks: [] }),
        }),
      }),
    );
    show();
    const rating = await tile("Ortalama puan");
    expect(rating).toHaveTextContent("Veri yok");
    expect(rating).toHaveTextContent("24 görüşmenin 2 tanesi puanlandı");
    expect(await tile("Haftalık yoklama")).toHaveTextContent("60 yoklama");
    expect(await tile("Ekip çalışması saati")).toHaveTextContent("Veri yok");
    expect(
      screen.getByText("Karşılaştırılacak bir önceki dönem yok."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Bu programda İŞKUR ekibi yok."),
    ).toBeInTheDocument();
  });

  it("shows the team hours' target, last day and students without work days", async () => {
    show();
    const hours = await tile("Ekip çalışması saati");
    expect(hours).toHaveTextContent("40,5");
    expect(hours).toHaveTextContent("Hedef: 50 saat");
    expect(hours).toHaveTextContent("20 Aralık 2026 gününe kadar");
    expect(hours).not.toHaveTextContent("çalışma günü girilmemiş");
  });

  it("says when nobody has a target", async () => {
    vi.mocked(getManagementSummary).mockResolvedValue(
      managementSummary({
        period: summaryPeriod({
          iskur: summaryIskur({
            hours: {
              countedTo: "2026-12-20",
              minutes: 120,
              targetMinutes: null,
              studentsWithoutWorkDays: 3,
            },
          }),
        }),
      }),
    );
    show();
    const hours = await tile("Ekip çalışması saati");
    expect(hours).toHaveTextContent("Hedef: Veri yok");
    expect(hours).toHaveTextContent("3 öğrencinin çalışma günü girilmemiş");
  });

  it("tells a reader who may not see the İŞKUR numbers", async () => {
    vi.mocked(getManagementSummary).mockResolvedValue(
      managementSummary({
        period: summaryPeriod({
          iskurAccess: IskurSummaryAccess.NotAvailableToYou,
          iskur: null,
        }),
      }),
    );
    show();
    expect(
      await screen.findByText(/İŞKUR sayılarını yalnız/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "İŞKUR" }),
    ).not.toBeInTheDocument();
  });

  it("does not mention İŞKUR in a program without it", async () => {
    vi.mocked(getManagementSummary).mockResolvedValue(
      managementSummary({
        period: summaryPeriod({
          iskurAccess: IskurSummaryAccess.NotInProgram,
          iskur: null,
        }),
      }),
    );
    show();
    await screen.findByText("Akran mentörlüğü");
    expect(screen.queryByText(/İŞKUR sayılarını/)).not.toBeInTheDocument();
    expect(screen.queryByText("Ekip çalışması saati")).not.toBeInTheDocument();
  });

  it("says a period outside the program has no data", async () => {
    vi.mocked(getManagementSummary).mockResolvedValue({
      previous: null,
      period: summaryPeriod({ countedTo: null, peer: null, iskur: null }),
    });
    show();
    expect(await screen.findByText(/^Veri yok: seçilen/)).toBeInTheDocument();
  });

  it("shows why the summary could not be read", async () => {
    vi.mocked(getManagementSummary).mockRejectedValue(new Error("Yetkin yok."));
    show();
    expect(await screen.findByText("Yetkin yok.")).toBeInTheDocument();
  });

  it("downloads the days shown, in the page's language or the one picked", async () => {
    const user = userEvent.setup();
    show();
    const days = expect.objectContaining({
      from: "2026-12-01",
      to: "2026-12-31",
    });

    await user.click(
      await screen.findByRole("button", { name: "Excel indir" }),
    );
    expect(downloadManagementSummary).toHaveBeenLastCalledWith(
      "program-1",
      days,
      { language: "tr", format: "XLSX" },
    );

    await user.selectOptions(screen.getByLabelText("Dosya dili"), "İngilizce");
    await user.click(screen.getByRole("button", { name: "PDF indir" }));
    expect(downloadManagementSummary).toHaveBeenLastCalledWith(
      "program-1",
      days,
      { language: "en", format: "PDF" },
    );
  });

  it("downloads the detail list apart from the summary, saying it has names", async () => {
    show();
    const button = await screen.findByRole("button", {
      name: "Detay listesini indir",
    });
    expect(button).toHaveAccessibleDescription("Bu dosya kişi adları içerir.");

    await userEvent.click(button);

    expect(downloadDetailList).toHaveBeenCalledWith(
      "program-1",
      expect.objectContaining({ from: "2026-12-01", to: "2026-12-31" }),
      "tr",
    );
    expect(downloadManagementSummary).not.toHaveBeenCalled();
  });

  it("keeps the picked file language when the period changes", async () => {
    const user = userEvent.setup();
    show();
    await user.selectOptions(
      await screen.findByLabelText("Dosya dili"),
      "İngilizce",
    );

    await user.selectOptions(screen.getByLabelText("Dönem"), "Kasım 2026");

    expect(await screen.findByLabelText("Dosya dili")).toHaveDisplayValue(
      "İngilizce",
    );
    await user.click(screen.getByRole("button", { name: "Excel indir" }));
    expect(downloadManagementSummary).toHaveBeenLastCalledWith(
      "program-1",
      expect.anything(),
      { language: "en", format: "XLSX" },
    );
  });

  it("says so when the file cannot be prepared", async () => {
    vi.mocked(downloadManagementSummary).mockRejectedValueOnce(
      new Error("down"),
    );
    show();

    await userEvent.click(
      await screen.findByRole("button", { name: "PDF indir" }),
    );

    await waitFor(() =>
      expect(
        useToastStore.getState().toasts.map((toast) => toast.message),
      ).toContain("down"),
    );
  });

  it("offers no file for a period with no data", async () => {
    vi.mocked(getManagementSummary).mockResolvedValue(
      managementSummary({ period: summaryPeriod({ peer: null, iskur: null }) }),
    );
    show();
    expect(await screen.findByLabelText("Dönem")).toBeVisible();
    await waitFor(() => expect(getManagementSummary).toHaveBeenCalled());
    expect(
      screen.queryByRole("button", { name: "PDF indir" }),
    ).not.toBeInTheDocument();
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <ManagementSummarySection program={program} />
      </InLocale>,
    );
    expect(await tile("Active students")).toHaveTextContent("31Up 3");
    expect(await tile("Weekly attendance")).toHaveTextContent("75%");
    expect(screen.getByLabelText("Period")).toHaveDisplayValue("December 2026");
  });
});
