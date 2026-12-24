"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { ChevronLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import {
  Field,
  Fields,
  Section,
  Tags,
  TextField,
} from "@/components/coordinator/peer-report-detail-view";
import { ProgramDetailFrame } from "@/components/coordinator/program-detail-frame";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import { ReportStatusPill } from "@/components/student/reports/report-status-pill";
import { usePeerMeetingReport } from "@/hooks/use-peer-report-review";
import { useProgramNavigation } from "@/hooks/use-program-navigation";
import {
  useReportDayLabel,
  useReportDuration,
} from "@/hooks/use-report-format";
import type { PeerMeetingReport } from "@/interfaces/peer-reports";
import { ProgramTab } from "@/lib/coordinator-program-detail";
import { programReportHref } from "@/lib/peer-report-review";
import { peerReportBadge } from "@/lib/peer-reports";
import { formatDateTime } from "@/lib/utils";

type Reviewed = ReturnType<typeof usePeerMeetingReport>;

/** One sent meeting report, read-only, opened from a session in Görüşmeler. */
export function PeerMeetingReportView({
  programId,
  reportId,
}: {
  programId: string;
  reportId: string;
}) {
  return (
    <ProgramDetailFrame programId={programId} tab={ProgramTab.Reports}>
      {() => <MeetingBody programId={programId} reportId={reportId} />}
    </ProgramDetailFrame>
  );
}

function MeetingBody({
  programId,
  reportId,
}: {
  programId: string;
  reportId: string;
}) {
  const t = useTranslations("iaCoordinator.peerReports.meeting");
  const navigation = useProgramNavigation(programId);
  const reviewed = usePeerMeetingReport(programId, reportId);
  return (
    <div className="flex flex-col gap-6">
      <Link
        href={navigation.resolveHref(programReportHref(programId))}
        className="inline-flex w-fit items-center gap-1 type-label-sm text-text-link hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" strokeWidth={1.5} />
        {t("back")}
      </Link>
      <MeetingContent reviewed={reviewed} />
    </div>
  );
}

function MeetingContent({ reviewed }: { reviewed: Reviewed }) {
  const t = useTranslations("iaCoordinator.peerReports.meeting");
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
  const { report, meeting } = reviewed;
  if (!report || !meeting) {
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
    <div className="flex max-w-3xl flex-col gap-6">
      <MeetingHeader mentor={report.mentor.fullName} meeting={meeting} />
      <MeetingSections meeting={meeting} />
    </div>
  );
}

function MeetingHeader({
  mentor,
  meeting,
}: {
  mentor: string;
  meeting: PeerMeetingReport;
}) {
  const t = useTranslations("iaCoordinator.peerReports.meeting");
  const tReview = useTranslations("iaCoordinator.peerReports");
  const locale = useLocale();
  const badge = peerReportBadge(meeting.status);
  return (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="type-h3 text-text-primary">{t("title")}</h2>
        {badge ? <ReportStatusPill badge={badge} /> : null}
      </div>
      <p className="type-body text-text-secondary">
        {t("subtitle", {
          mentor,
          mentee: meeting.mentee.fullName,
          date: formatDateTime(meeting.scheduledAt, locale),
        })}
      </p>
      {meeting.submittedAt ? (
        <p className="type-caption text-text-muted">
          {tReview("submitted", {
            date: formatDateTime(meeting.submittedAt, locale),
          })}
        </p>
      ) : null}
      <p className="type-body-sm text-text-muted">{t("readOnly")}</p>
    </header>
  );
}

function MeetingSections({ meeting }: { meeting: PeerMeetingReport }) {
  const t = useTranslations("iaCoordinator.peerReports.meeting");
  const tNone = useTranslations("iaCoordinator.peerReports.detail");
  const tForm = useTranslations("iaIskurReports.meeting");
  const tSkill = useTranslations("iaIskurReports.skills");
  const duration = useReportDuration();
  const dayLabel = useReportDayLabel();
  const none = tNone("none");
  const minutes = (value: number | null) =>
    value === null ? none : duration(value);
  return (
    <>
      <Section id="meeting-info" title={tForm("sections.MEETING.title")}>
        <Fields>
          <Field label={tForm("meetingType")}>
            {meeting.meetingType ? tForm(`types.${meeting.meetingType}`) : none}
          </Field>
          <Field label={tForm("format")}>
            {meeting.meetingFormat
              ? tForm(`formats.${meeting.meetingFormat}`)
              : none}
          </Field>
          <Field label={t("plannedDuration")}>
            {duration(meeting.plannedDurationMinutes)}
          </Field>
          <Field label={tForm("duration")}>
            {minutes(meeting.actualDurationMinutes)}
          </Field>
          <Field label={t("preparation")}>
            {minutes(meeting.preparationMinutes)}
          </Field>
          <Field label={t("followUpTime")}>
            {minutes(meeting.followUpMinutes)}
          </Field>
        </Fields>
      </Section>
      <Section id="meeting-topic" title={tForm("sections.TOPIC.title")}>
        <Fields>
          <Field label={tForm("topicsLabel")}>
            {meeting.topics.length === 0 ? (
              t("noTopics")
            ) : (
              <Tags
                labels={meeting.topics.map((topic) => tForm(`topics.${topic}`))}
              />
            )}
          </Field>
          <TextField label={tForm("menteeNeed")} value={meeting.menteeNeed} />
        </Fields>
      </Section>
      <Section id="meeting-details" title={tForm("sections.DETAILS.title")}>
        <Fields>
          <TextField label={tForm("discussion")} value={meeting.discussion} />
          <TextField label={tForm("approach")} value={meeting.approach} />
        </Fields>
      </Section>
      <Section id="meeting-skills" title={tForm("sections.SKILLS.title")}>
        <Fields>
          <Field label={tForm("skillsLabel")}>
            {meeting.skills.length === 0 ? (
              t("noSkills")
            ) : (
              <Tags labels={meeting.skills.map((skill) => tSkill(skill))} />
            )}
          </Field>
          <TextField
            label={tForm("skillExample")}
            value={meeting.skillExample}
          />
        </Fields>
      </Section>
      <Section id="meeting-outcomes" title={tForm("sections.OUTCOMES.title")}>
        <Fields>
          <TextField label={tForm("outcome")} value={meeting.outcome} />
          <Field label={tForm("actionsLabel")}>
            {meeting.actions.length === 0 ? (
              tForm("noActions")
            ) : (
              <ul className="flex flex-col gap-2">
                {meeting.actions.map((action) => (
                  <li key={action.id}>
                    {`${action.text} · ${t(`owners.${action.owner}`)}`}
                    {action.dueDate
                      ? ` · ${t("actionDue", { date: dayLabel(action.dueDate) })}`
                      : null}
                    {action.done ? ` · ${t("actionDone")}` : null}
                  </li>
                ))}
              </ul>
            )}
          </Field>
          <Field label={tForm("followUp")}>
            <FollowUp meeting={meeting} />
          </Field>
        </Fields>
      </Section>
      <Section
        id="meeting-evaluation"
        title={tForm("sections.EVALUATION.title")}
      >
        <Fields>
          <Field label={tForm("productivity")}>
            {meeting.productivity === null
              ? none
              : t("productivityValue", { value: meeting.productivity })}
          </Field>
          <TextField label={tForm("nextTime")} value={meeting.nextTime} />
          <Field label={tForm("support")}>
            <SupportAnswer needed={meeting.coordinatorSupportNeeded} />
          </Field>
        </Fields>
      </Section>
    </>
  );
}

function FollowUp({ meeting }: { meeting: PeerMeetingReport }) {
  const t = useTranslations("iaCoordinator.peerReports.meeting");
  const tForm = useTranslations("iaIskurReports.meeting");
  const locale = useLocale();
  if (!meeting.followUpNeeded) return t("followUpNo");
  if (!meeting.followUpAt) return tForm("followUp");
  return formatDateTime(meeting.followUpAt, locale);
}

/** Left unanswered reads "—", so it isn't taken for a "Hayır". */
function SupportAnswer({ needed }: { needed: boolean | null }) {
  const tForm = useTranslations("iaIskurReports.meeting");
  const tNone = useTranslations("iaCoordinator.peerReports.detail");
  if (needed === null) return tNone("none");
  return needed ? tForm("supportYes") : tForm("supportNo");
}
