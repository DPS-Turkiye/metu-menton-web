"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { ReportStatusPill } from "@/components/student/reports/report-status-pill";
import { useSentDailyReports } from "@/hooks/use-sent-daily-reports";

type History = ReturnType<typeof useSentDailyReports>;

/** "Geçmiş raporlar": every daily report the mentor sent, newest first; each opens its day. */
// TEST UI: placeholder until the design team's screen; replace when it arrives.
export function PastDailyReports({ openDay }: { openDay: string }) {
  const t = useTranslations("iaIskurReports");
  const history = useSentDailyReports(openDay);
  return (
    <Card compact labelledBy="daily-history-title">
      <h2
        id="daily-history-title"
        className="type-title-card text-text-primary"
      >
        {t("daily.historyTitle")}
      </h2>
      <HistoryBody history={history} />
    </Card>
  );
}

function HistoryBody({ history }: { history: History }) {
  const t = useTranslations("iaIskurReports");
  if (history.isLoading)
    return <HistoryNote text={t("daily.historyLoading")} />;
  if (history.failed) return <HistoryNote text={t("daily.historyFailed")} />;
  if (history.isEmpty) return <HistoryNote text={t("daily.historyEmpty")} />;
  return (
    <>
      <ul className="mt-3 flex flex-col divide-y divide-border-subtle">
        {history.rows.map((row) => (
          <li key={row.date} className="py-3">
            <Link
              href={row.href}
              aria-current={row.isOpen ? "date" : undefined}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-card px-2 py-1 focus-visible:outline-2 focus-visible:outline-border-selected ${
                row.isOpen
                  ? "bg-background-selected"
                  : "hover:bg-background-subtle"
              }`}
            >
              <span className="flex flex-col">
                <span className="type-label text-text-primary">
                  {row.label}
                </span>
                <span className="type-caption text-text-muted">
                  {row.sentText}
                </span>
              </span>
              {row.badge ? <ReportStatusPill badge={row.badge} /> : null}
            </Link>
          </li>
        ))}
      </ul>
      {history.showAllLabel ? (
        <Button
          variant={ButtonVariant.Tertiary}
          className="mt-2 w-fit text-text-accent"
          onClick={history.showAll}
        >
          {history.showAllLabel}
        </Button>
      ) : null}
    </>
  );
}

function HistoryNote({ text }: { text: string }) {
  return <p className="mt-3 type-body-sm text-text-muted">{text}</p>;
}
