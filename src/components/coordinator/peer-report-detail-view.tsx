"use client";

// TEST UI: the Revised pages leave the coordinator's screens out; this reads like the leader's review (Figma 9.2)
// until the design team draws it; replace it when that arrives.
import { ChevronLeft, LifeBuoy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { ProgramDetailFrame } from "@/components/coordinator/program-detail-frame";
import { Button, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import { ReportStatusPill } from "@/components/student/reports/report-status-pill";
import { usePeerReviewedReport } from "@/hooks/use-peer-report-review";
import { useProgramNavigation } from "@/hooks/use-program-navigation";
import {
  useReportDayLabel,
  useReportDuration,
} from "@/hooks/use-report-format";
import {
  PEER_REVISION_NOTE_MAX,
  PeerReportKind,
  type PeerReviewedReport,
} from "@/interfaces/peer-report-review";
import {
  PeerReportStatus,
  type PeerDailyReport,
  type PeerMeetingReport,
  type PeerWeeklyReport,
} from "@/interfaces/peer-reports";
import { ProgramTab } from "@/lib/coordinator-program-detail";
import { peerReportsHref, reviewedFacts } from "@/lib/peer-report-review";
import { peerReportBadge } from "@/lib/peer-reports";
import { formatCalendarDay, formatDateTime } from "@/lib/utils";

type Reviewed = ReturnType<typeof usePeerReviewedReport>;

/** One sent peer-mentor report, read-only; a weekly summary in review also takes the coordinator's decision. */
export function PeerReportDetailView({
  programId,
  kind,
  reportId,
}: {
  programId: string;
  kind: PeerReportKind;
  reportId: string;
}) {
  return (
    <ProgramDetailFrame programId={programId} tab={ProgramTab.Reports}>
      {() => (
        <DetailBody programId={programId} kind={kind} reportId={reportId} />
      )}
    </ProgramDetailFrame>
  );
}

function DetailBody({
  programId,
  kind,
  reportId,
}: {
  programId: string;
  kind: PeerReportKind;
  reportId: string;
}) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const navigation = useProgramNavigation(programId);
  const reviewed = usePeerReviewedReport(programId, kind, reportId);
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
  const { report } = reviewed;
  if (!report) {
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
        <ReportHeader report={report} />
        <ReportBody report={report} />
      </div>
      <aside className="flex flex-col gap-6">
        <DecisionCard reviewed={reviewed} report={report} />
      </aside>
    </div>
  );
}

function ReportHeader({ report }: { report: PeerReviewedReport }) {
  const t = useTranslations("iaCoordinator.peerReports");
  const tDetail = useTranslations("iaCoordinator.peerReports.detail");
  const locale = useLocale();
  const dayLabel = useReportDayLabel();
  const facts = reviewedFacts(report);
  const badge = peerReportBadge(facts.status);
  return (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="type-h3 text-text-primary">
          {t(`kinds.${report.kind}`)}
        </h2>
        {badge ? <ReportStatusPill badge={badge} /> : null}
        {report.daily?.late ? (
          <StatusBadge tone={StatusTone.Warning}>{tDetail("late")}</StatusBadge>
        ) : null}
      </div>
      <p className="type-body text-text-secondary">
        {report.mentor.fullName}
        {facts.day
          ? ` · ${headerDay(report.kind, facts.day, dayLabel, t, locale)}`
          : null}
      </p>
      {facts.submittedAt ? (
        <p className="type-caption text-text-muted">
          {t("submitted", { date: formatDateTime(facts.submittedAt, locale) })}
        </p>
      ) : null}
      {facts.revisionNote ? (
        <InlineAlert tone={StatusTone.Info} title={tDetail("revisionNote")}>
          <p className="whitespace-pre-line">{facts.revisionNote}</p>
        </InlineAlert>
      ) : null}
    </header>
  );
}

function headerDay(
  kind: PeerReportKind,
  day: string,
  dayLabel: (day: string) => string,
  t: ReturnType<typeof useTranslations<"iaCoordinator.peerReports">>,
  locale: string,
) {
  switch (kind) {
    case PeerReportKind.Meeting:
      return formatDateTime(day, locale);
    case PeerReportKind.Daily:
      return dayLabel(day);
    case PeerReportKind.Weekly:
      return t("weekOf", { day: dayLabel(day) });
  }
}

function ReportBody({ report }: { report: PeerReviewedReport }) {
  if (report.meeting) return <MeetingBody report={report.meeting} />;
  if (report.daily) return <DailyBody report={report.daily} />;
  if (report.weekly) return <WeeklyBody report={report.weekly} />;
  return null;
}

function Section({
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
      <dl className="flex flex-col gap-4">{children}</dl>
    </Card>
  );
}

/** One answer; an empty one reads "—" so a coordinator sees it was left out, not lost. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="type-label-sm text-text-secondary">{label}</dt>
      <dd className="type-body whitespace-pre-line break-words text-text-primary">
        {children}
      </dd>
    </div>
  );
}

function TextField({ label, value }: { label: string; value: string | null }) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  return <Field label={label}>{value?.trim() ? value : t("none")}</Field>;
}

function Tags({ labels }: { labels: string[] }) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  if (labels.length === 0) return <>{t("none")}</>;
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

function MeetingBody({ report }: { report: PeerMeetingReport }) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  const tm = useTranslations("iaCoordinator.peerReports.detail.meeting");
  const tLabels = useTranslations("iaIskurReports.meeting");
  const tSkill = useTranslations("iaIskurReports.skills");
  const locale = useLocale();
  const duration = useReportDuration();
  const minutes = (value: number | null) =>
    value === null ? t("none") : duration(value);
  return (
    <>
      {report.coordinatorSupportNeeded ? (
        <InlineAlert tone={StatusTone.Warning} title={tm("support")}>
          <LifeBuoy aria-hidden className="size-4" strokeWidth={1.5} />
        </InlineAlert>
      ) : null}
      <Section id="peer-report-meeting-info" title={tm("info")}>
        <TextField label={tm("mentee")} value={report.mentee.fullName} />
        <TextField
          label={tm("when")}
          value={formatDateTime(report.scheduledAt, locale)}
        />
        <TextField
          label={tm("type")}
          value={
            report.meetingType ? tLabels(`types.${report.meetingType}`) : null
          }
        />
        <TextField
          label={tm("format")}
          value={
            report.meetingFormat
              ? tLabels(`formats.${report.meetingFormat}`)
              : null
          }
        />
        <Field label={tm("time")}>
          {`${tm("meetingMinutes")}: ${minutes(report.actualDurationMinutes)} · ${tm("preparation")}: ${minutes(report.preparationMinutes)} · ${tm("followUp")}: ${minutes(report.followUpMinutes)}`}
        </Field>
      </Section>
      <Section id="peer-report-meeting-content" title={tm("content")}>
        <Field label={tm("topics")}>
          <Tags
            labels={report.topics.map((topic) => tLabels(`topics.${topic}`))}
          />
        </Field>
        <TextField label={tm("need")} value={report.menteeNeed} />
        <TextField label={tm("discussion")} value={report.discussion} />
        <TextField label={tm("approach")} value={report.approach} />
        <Field label={tm("skills")}>
          <Tags labels={report.skills.map((skill) => tSkill(skill))} />
        </Field>
        <TextField label={tm("skillExample")} value={report.skillExample} />
        <TextField label={tm("outcome")} value={report.outcome} />
        <Field label={tm("actions")}>
          {report.actions.length === 0 ? (
            tm("noActions")
          ) : (
            <ul className="flex flex-col gap-2">
              {report.actions.map((action) => (
                <li key={action.id}>
                  {`${tLabels(`owners.${action.owner}`)}: ${action.text}`}
                  <span className="block type-caption text-text-muted">
                    {action.done ? tm("actionDone") : tm("actionOpen")}
                    {action.dueDate
                      ? ` · ${tm("actionDue", { date: formatCalendarDay(action.dueDate, locale) })}`
                      : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Field>
      </Section>
      <Section id="peer-report-meeting-evaluation" title={tm("evaluation")}>
        <Field label={tm("followUpNeeded")}>
          {report.followUpNeeded ? t("yes") : t("no")}
        </Field>
        {report.followUpAt ? (
          <TextField
            label={tm("followUpAt")}
            value={formatDateTime(report.followUpAt, locale)}
          />
        ) : null}
        <TextField
          label={tm("productivity")}
          value={
            report.productivity === null
              ? null
              : tm("productivityValue", { value: report.productivity })
          }
        />
        <TextField label={tm("nextTime")} value={report.nextTime} />
      </Section>
    </>
  );
}

function DailyBody({ report }: { report: PeerDailyReport }) {
  const td = useTranslations("iaCoordinator.peerReports.detail.daily");
  const tActivity = useTranslations("iaIskurReports.activity");
  const tSkill = useTranslations("iaIskurReports.skills");
  const locale = useLocale();
  const duration = useReportDuration();
  return (
    <>
      <Section id="peer-report-daily-meetings" title={td("meetings")}>
        {report.meetings.length === 0 ? (
          <p className="type-body-sm text-text-secondary">{td("noMeetings")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {report.meetings.map((meeting) => (
              <li
                key={meeting.meetingId}
                className="type-body text-text-primary"
              >
                {td("meetingLine", {
                  name: meeting.menteeName,
                  time: formatDateTime(meeting.scheduledAt, locale),
                  duration: duration(meeting.meetingMinutes),
                })}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section id="peer-report-daily-activities" title={td("activities")}>
        {report.activities.length === 0 ? (
          <p className="type-body-sm text-text-secondary">
            {td("noActivities")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {report.activities.map((activity) => (
              <li key={activity.id}>
                <p className="type-label text-text-primary">{activity.title}</p>
                <p className="type-body-sm text-text-secondary">
                  {tActivity("meta", {
                    type: tActivity(`types.${activity.type}`),
                    duration: duration(activity.durationMinutes),
                  })}
                  {activity.menteeName ? ` · ${activity.menteeName}` : null}
                </p>
                {activity.description ? (
                  <p className="mt-1 type-body-sm whitespace-pre-line text-text-primary">
                    {activity.description}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section id="peer-report-daily-evaluation" title={td("evaluation")}>
        <TextField label={td("didToday")} value={report.didToday} />
        <TextField label={td("challenge")} value={report.challenge} />
        <Field label={td("skills")}>
          <Tags labels={report.skills.map((skill) => tSkill(skill))} />
        </Field>
        <TextField label={td("learned")} value={report.learned} />
        <TextField label={td("tomorrowPlan")} value={report.tomorrowPlan} />
        <TextField
          label={td("recorded")}
          value={duration(report.recordedMinutes)}
        />
      </Section>
    </>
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
      </Section>
      <Section id="peer-report-weekly-days" title={tw("days")}>
        <p className="type-body-sm text-text-secondary">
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
        <TextField label={tw("needsObserved")} value={report.needsObserved} />
        <TextField label={tw("growth")} value={report.growth} />
        <TextField label={tw("nextWeekPlan")} value={report.nextWeekPlan} />
      </Section>
    </>
  );
}

/** The right column: "Onayla" / "Revizyon iste" on a weekly summary in review, otherwise why there is no decision. */
function DecisionCard({
  reviewed,
  report,
}: {
  reviewed: Reviewed;
  report: PeerReviewedReport;
}) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  return (
    <Card labelledBy="peer-report-decision">
      <h3 id="peer-report-decision" className="type-h4 text-text-primary">
        {t("decisionTitle")}
      </h3>
      {reviewed.decidable ? (
        <DecisionForm reviewed={reviewed} />
      ) : (
        <p className="mt-2 type-body-sm text-text-secondary">
          {decidedText(report, t)}
        </p>
      )}
    </Card>
  );
}

function decidedText(
  report: PeerReviewedReport,
  t: ReturnType<typeof useTranslations<"iaCoordinator.peerReports.detail">>,
) {
  if (report.kind !== PeerReportKind.Weekly) return t("decidedWithWeek");
  if (report.weekly?.status === PeerReportStatus.RevisionRequested) {
    return t("decidedRevision");
  }
  return t("decidedApproved");
}

function DecisionForm({ reviewed }: { reviewed: Reviewed }) {
  const t = useTranslations("iaCoordinator.peerReports.detail");
  if (!reviewed.revising) {
    return (
      <div className="mt-2 flex flex-col gap-4">
        <p className="type-body-sm text-text-secondary">{t("decisionHint")}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={reviewed.approve} disabled={reviewed.busy}>
            {t("approve")}
          </Button>
          <Button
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
