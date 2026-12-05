// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { Card } from "@/components/ia/card";
import { BackButton } from "@/components/student/ia/back-button";
import { useSessionRecording } from "@/hooks/use-session-recording";
import type { ReceivedMeetingReport, TranscriptLine } from "@/types/assistant";

const APPOINTMENTS_HREF = "/student/appointments";

/** A recorded peer session's AI meeting report and transcript, read-only, for its two people. */
export function SessionRecordingScreen({ meetingId }: { meetingId: string }) {
  const t = useTranslations("iaStudent.appointments.recording.screen");
  const recording = useSessionRecording(meetingId);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <BackButton href={APPOINTMENTS_HREF}>{t("back")}</BackButton>
      <div className="flex flex-col gap-1">
        <h1 className="type-h3 text-text-primary">{t("title")}</h1>
        <p className="type-body-sm text-text-muted">{t("deletedAfter")}</p>
      </div>
      {recording.isPending ? (
        <p role="status" className="type-body-sm text-text-muted">
          {t("loading")}
        </p>
      ) : recording.isError ? (
        <p role="alert" className="type-body-sm text-status-error-text">
          {t("failed")}
        </p>
      ) : (
        <>
          <Card labelledBy="session-report-title">
            <h2 id="session-report-title" className="type-h4 text-text-primary">
              {t("report")}
            </h2>
            {recording.data.report ? (
              <ReportBody report={recording.data.report} />
            ) : (
              <p className="type-body-sm text-text-muted">{t("noReport")}</p>
            )}
          </Card>
          <Card labelledBy="session-transcript-title">
            <h2
              id="session-transcript-title"
              className="type-h4 text-text-primary"
            >
              {t("transcript")}
            </h2>
            {recording.data.transcript?.length ? (
              <Transcript lines={recording.data.transcript} />
            ) : (
              <p className="type-body-sm text-text-muted">
                {t("noTranscript")}
              </p>
            )}
          </Card>
        </>
      )}
    </main>
  );
}

function ReportBody({ report }: { report: ReceivedMeetingReport }) {
  const t = useTranslations("iaStudent.appointments.recording.screen");
  return (
    <div className="mt-3 flex flex-col gap-4">
      <p className="type-body text-text-primary">{report.summary}</p>
      <ReportList title={t("topics")} items={report.topicsDiscussed} />
      <ReportList title={t("decisions")} items={report.decisions} />
      <ReportList
        title={t("actions")}
        items={(report.actionItems ?? []).map((item) =>
          [item.task, item.owner, item.due].filter(Boolean).join(" · "),
        )}
      />
      <ReportList title={t("nextSteps")} items={report.nextSteps} />
      <ReportList title={t("risks")} items={report.risksOrBlockers} />
    </div>
  );
}

function ReportList({
  title,
  items,
}: {
  title: string;
  items: string[] | null | undefined;
}) {
  // A line the report repeats says nothing new, and each line is then its own key.
  const lines = [...new Set(items ?? [])];
  if (!lines.length) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 className="type-overline text-text-secondary">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 type-body-sm text-text-primary">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}

function Transcript({ lines }: { lines: TranscriptLine[] }) {
  return (
    <ol className="mt-3 flex flex-col gap-3">
      {lines.map((line) => (
        <li key={line.id} className="flex flex-col gap-0.5">
          <span className="type-label text-text-accent">{line.speaker}</span>
          <p className="type-body-sm break-words text-text-primary">
            {line.text}
          </p>
        </li>
      ))}
    </ol>
  );
}
