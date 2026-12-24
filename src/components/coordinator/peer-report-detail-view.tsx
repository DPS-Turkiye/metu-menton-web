"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { ChevronLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

import { ProgramDetailFrame } from "@/components/coordinator/program-detail-frame";
import { Button, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import { ReportStatusPill } from "@/components/student/reports/report-status-pill";
import { usePeerWeeklyReport } from "@/hooks/use-peer-report-review";
import { useProgramNavigation } from "@/hooks/use-program-navigation";
import {
  useReportDayLabel,
  useReportDuration,
} from "@/hooks/use-report-format";
import { PEER_REVISION_NOTE_MAX } from "@/interfaces/peer-report-review";
import {
  PeerReportStatus,
  type PeerWeeklyReport,
} from "@/interfaces/peer-reports";
import { ProgramTab } from "@/lib/coordinator-program-detail";
import { peerReportsHref } from "@/lib/peer-report-review";
import { peerReportBadge } from "@/lib/peer-reports";
import { formatDateTime } from "@/lib/utils";

type Reviewed = ReturnType<typeof usePeerWeeklyReport>;

/** One sent weekly summary, read-only, with the coordinator's decision while it is in review. */
export function PeerReportDetailView({
  programId,
  reportId,
}: {
  programId: string;
  reportId: string;
}) {
  return (
    <ProgramDetailFrame programId={programId} tab={ProgramTab.Reports}>
      {() => <DetailBody programId={programId} reportId={reportId} />}
    </ProgramDetailFrame>
  );
}

function DetailBody({
  programId,
  reportId,
}: {
  programId: string;
  reportId: string;
}) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const navigation = useProgramNavigation(programId);
  const reviewed = usePeerWeeklyReport(programId, reportId);
  return (
    <div className="flex flex-col gap-6">
      <Link
        href={navigation.resolveHref(peerReportsHref(programId))}
        className="inline-flex w-fit items-center gap-1 type-label-sm text-text-link hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" strokeWidth={1.5} />
        {t("back")}
      </Link>
      <DetailContent reviewed={reviewed} />
    </div>
  );
}

function DetailContent({ reviewed }: { reviewed: Reviewed }) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  if (reviewed.loading) {
    return (
      <p role="status" className="type-body-sm text-text-muted">
        {t("loading")}
      </p>
    );
  }
  if (reviewed.elsewhere) {
    return (
      <InlineAlert tone={StatusTone.Warning}>{t("otherProgram")}</InlineAlert>
    );
  }
  const { report, week } = reviewed;
  if (!report || !week) {
    return (
      <InlineAlert tone={StatusTone.Error} title={t("loadFailed")}>
        <button
          type="button"
          onClick={reviewed.retry}
          className="mt-2 type-label-sm text-text-link hover:underline"
        >
          {t("retry")}
        </button>
      </InlineAlert>
    );
  }
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-6">
        <ReportHeader mentor={report.mentor.fullName} week={week} />
        <WeeklyBody report={week} />
      </div>
      <aside className="flex flex-col gap-6">
        <DecisionCard reviewed={reviewed} week={week} />
      </aside>
    </div>
  );
}

function ReportHeader({
  mentor,
  week,
}: {
  mentor: string;
  week: PeerWeeklyReport;
}) {
  const t = useTranslations("iaCoordinator.peerReports");
  const tDetail = useTranslations("iaCoordinator.peerReports.detail");
  const locale = useLocale();
  const dayLabel = useReportDayLabel();
  const badge = peerReportBadge(week.status);
  return (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="type-h3 text-text-primary">{t("weekly")}</h2>
        {badge ? <ReportStatusPill badge={badge} /> : null}
      </div>
      <p className="type-body text-text-secondary">
        {`${mentor} · ${t("weekOf", { day: dayLabel(week.weekStart) })}`}
      </p>
      {week.submittedAt ? (
        <p className="type-caption text-text-muted">
          {t("submitted", { date: formatDateTime(week.submittedAt, locale) })}
        </p>
      ) : null}
      {week.revisionNote ? (
        <InlineAlert tone={StatusTone.Info} title={tDetail("revisionNote")}>
          <p className="whitespace-pre-line">{week.revisionNote}</p>
        </InlineAlert>
      ) : null}
    </header>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card labelledBy={id}>
      <h3 id={id} className="mb-4 type-h4 text-text-primary">
        {title}
      </h3>
      {children}
    </Card>
  );
}

/** A section's answers; only `Field`s go inside, so the list stays a valid `<dl>`. */
export function Fields({ children }: { children: ReactNode }) {
  return <dl className="flex flex-col gap-4">{children}</dl>;
}

/** One answer; an empty one reads "—" so a coordinator sees it was left out, not lost. */
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="type-label-sm text-text-secondary">{label}</dt>
      <dd className="type-body whitespace-pre-line break-words text-text-primary">
        {children}
      </dd>
    </div>
  );
}

export function TextField({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  return <Field label={label}>{value?.trim() ? value : t("none")}</Field>;
}

export function Tags({ labels }: { labels: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {labels.map((label) => (
        <li
          key={label}
          className="rounded-full bg-background-subtle px-3 py-1 type-label-sm text-text-primary"
        >
          {label}
        </li>
      ))}
    </ul>
  );
}

function WeeklyBody({ report }: { report: PeerWeeklyReport }) {
  const tw = useTranslations("iaCoordinator.peerReports.detail.weekly");
  const dayLabel = useReportDayLabel();
  const duration = useReportDuration();
  const { summary } = report;
  return (
    <>
      <Section id="peer-report-weekly-summary" title={tw("summary")}>
        <Fields>
          <TextField
            label={tw("meetings")}
            value={tw("meetingsSplit", {
              total: summary.meetings,
              first: summary.firstMeetings,
              followUp: summary.followUpMeetings,
            })}
          />
          <Field label={tw("mentees")}>
            {summary.mentees.length === 0 ? (
              tw("noMentees")
            ) : (
              <Tags labels={summary.mentees.map((mentee) => mentee.fullName)} />
            )}
          </Field>
          <TextField
            label={tw("reports")}
            value={tw("reportsValue", {
              sent: summary.meetingReportsSent,
              total: summary.meetingReportsTotal,
            })}
          />
          <TextField
            label={tw("activities")}
            value={String(summary.activities)}
          />
          <TextField
            label={tw("recorded")}
            value={duration(summary.recordedMinutes)}
          />
        </Fields>
      </Section>
      <Section id="peer-report-weekly-days" title={tw("days")}>
        <p className="mb-3 type-body-sm text-text-secondary">
          {tw("dailySent", {
            sent: report.dailySent,
            required: report.dailyRequired,
          })}
        </p>
        <ul className="flex flex-col gap-2">
          {report.days.map((day) => {
            const badge = peerReportBadge(
              day.status,
              day.missingMeetingReports,
            );
            return (
              <li
                key={day.date}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="type-body text-text-primary">
                  {dayLabel(day.date)}
                </span>
                {badge ? <ReportStatusPill badge={badge} /> : null}
              </li>
            );
          })}
        </ul>
      </Section>
      <Section id="peer-report-weekly-evaluation" title={tw("evaluation")}>
        <Fields>
          <TextField label={tw("needsObserved")} value={report.needsObserved} />
          <TextField label={tw("growth")} value={report.growth} />
          <TextField label={tw("nextWeekPlan")} value={report.nextWeekPlan} />
        </Fields>
      </Section>
    </>
  );
}

/**
 * Runs `effect` when `value` changes after the first render, so focus moves only when the reader's own action
 * removed what was focused, never on page load.
 */
function useOnChange<T>(value: T, effect: (previous: T) => void) {
  const previous = useRef(value);
  useEffect(() => {
    if (previous.current === value) return;
    const before = previous.current;
    previous.current = value;
    effect(before);
  });
}

/** The right column: "Onayla" / "Revizyon iste" while the week is in review, otherwise the decision made. */
function DecisionCard({
  reviewed,
  week,
}: {
  reviewed: Reviewed;
  week: PeerWeeklyReport;
}) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const heading = useRef<HTMLHeadingElement>(null);
  // Once decided the buttons are gone; focus goes to the card that now says what was decided.
  useOnChange(reviewed.decidable, (wasDecidable) => {
    if (wasDecidable) heading.current?.focus();
  });
  return (
    <Card labelledBy="peer-report-decision">
      <h3
        ref={heading}
        id="peer-report-decision"
        tabIndex={-1}
        className="type-h4 text-text-primary focus-visible:outline-2 focus-visible:outline-border-selected"
      >
        {t("decisionTitle")}
      </h3>
      {reviewed.decidable ? (
        <DecisionForm reviewed={reviewed} />
      ) : (
        <p className="mt-2 type-body-sm text-text-secondary">
          {week.status === PeerReportStatus.RevisionRequested
            ? t("decidedRevision")
            : t("decidedApproved")}
        </p>
      )}
    </Card>
  );
}

function DecisionForm({ reviewed }: { reviewed: Reviewed }) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const reviseButton = useRef<HTMLButtonElement>(null);
  // "Vazgeç" removes the form; focus returns to the button that opened it.
  useOnChange(reviewed.revising, (wasRevising) => {
    if (wasRevising) reviseButton.current?.focus();
  });
  if (reviewed.revising) return <RevisionForm reviewed={reviewed} />;
  return (
    <div className="mt-2 flex flex-col gap-4">
      <p className="type-body-sm text-text-secondary">{t("decisionHint")}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={reviewed.approve} disabled={reviewed.busy}>
          {t("approve")}
        </Button>
        <Button
          ref={reviseButton}
          variant={ButtonVariant.Secondary}
          onClick={reviewed.startRevision}
          disabled={reviewed.busy}
        >
          {t("revise")}
        </Button>
      </div>
    </div>
  );
}

function RevisionForm({ reviewed }: { reviewed: Reviewed }) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const noteField = useRef<HTMLTextAreaElement>(null);
  // "Revizyon iste" opens this form for the note, so the note takes the focus.
  useEffect(() => noteField.current?.focus(), []);
  return (
    <form
      className="mt-3 flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        reviewed.sendRevision();
      }}
    >
      <label
        htmlFor="peer-report-revision"
        className="type-label-sm text-text-secondary"
      >
        {t("revisionLabel")}
      </label>
      <textarea
        ref={noteField}
        id="peer-report-revision"
        value={reviewed.note}
        maxLength={PEER_REVISION_NOTE_MAX}
        placeholder={t("revisionPlaceholder")}
        aria-describedby="peer-report-revision-count"
        onChange={(event) => reviewed.setNote(event.target.value)}
        className="min-h-[120px] w-full rounded-input border border-border-control bg-background-surface px-3 py-2.5 type-body-sm text-text-primary placeholder:text-text-placeholder focus-visible:outline-2 focus-visible:outline-border-selected"
      />
      <p
        id="peer-report-revision-count"
        className="type-caption text-text-muted"
      >
        {t("revisionCount", {
          count: reviewed.note.length,
          max: PEER_REVISION_NOTE_MAX,
        })}
      </p>
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant={ButtonVariant.Ghost}
          onClick={reviewed.cancelRevision}
          disabled={reviewed.busy}
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          variant={ButtonVariant.Destructive}
          disabled={reviewed.busy || !reviewed.noteReady}
        >
          {t("sendRevision")}
        </Button>
      </div>
    </form>
  );
}
