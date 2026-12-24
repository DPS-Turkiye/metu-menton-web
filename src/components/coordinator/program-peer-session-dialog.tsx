"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useId, type ReactNode } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { useProgramNavigation } from "@/hooks/use-program-navigation";
import { useProgramPeerSession } from "@/hooks/use-program-peer-session";
import {
  PeerSessionReportState,
  type ProgramPeerSessionRow,
} from "@/interfaces/program-report";
import { peerMeetingReportHref } from "@/lib/peer-report-review";
import { PEER_SESSION_STATE_CHIP } from "@/lib/program-peer-sessions";
import { formatDateTime } from "@/lib/utils";

/**
 * A Görüşmeler row opened: everything the row shows, and where its meeting report stands. The row is shown at once;
 * the report's state comes from the backend, by the review screens' own rules.
 */
export function ProgramPeerSessionDialog({
  programId,
  row,
  onClose,
}: {
  programId: string;
  row: ProgramPeerSessionRow;
  onClose: () => void;
}) {
  const t = useTranslations("programReport.peerSessions");
  const tDetail = useTranslations("programReport.peerSessions.detail");
  const tTopic = useTranslations("peerTopics");
  const locale = useLocale();
  const titleId = useId();
  const detail = useProgramPeerSession(programId, row.meetingId);
  const session = detail.data?.session ?? row;
  const rating = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (
    <ModalDialog
      labelledBy={titleId}
      onClose={onClose}
      dismissOnBackdrop
      panelClassName="w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl outline-none"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="text-[18px] font-semibold text-[#22262b]">
          {tDetail("title")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={tDetail("close")}
          className="grid size-8 place-items-center rounded-full text-[#676e78] hover:bg-[#f1f3f5]"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[13px]">
        <Row label={t("when")}>
          {formatDateTime(session.scheduledAt, locale)}
        </Row>
        <Row label={t("mentor")}>{session.mentor?.name ?? t("unknown")}</Row>
        <Row label={t("mentee")}>{session.mentee.name}</Row>
        <Row label={t("category")}>
          {session.category ? tTopic(session.category) : tDetail("noCategory")}
        </Row>
        <Row label={t("format")}>
          {session.format
            ? t(`formats.${session.format}`)
            : tDetail("noFormat")}
        </Row>
        <Row label={t("duration")}>
          {t("minutes", { count: session.durationMinutes })}
        </Row>
        <Row label={t("state")}>
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-medium ${PEER_SESSION_STATE_CHIP[session.state]}`}
          >
            {t(`states.${session.state}`)}
          </span>
        </Row>
        <Row label={t("rating")}>
          {session.rating === null
            ? tDetail("noRating")
            : rating.format(session.rating)}
        </Row>
      </dl>
      <section className="space-y-2 border-t border-[#e9ecef] pt-4">
        <h3 className="text-[13px] font-semibold text-[#22262b]">
          {tDetail("report")}
        </h3>
        <ReportPart programId={programId} detail={detail} />
      </section>
    </ModalDialog>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-[#858c96]">{label}</dt>
      <dd className="text-[#22262b]">{children}</dd>
    </>
  );
}

function ReportPart({
  programId,
  detail,
}: {
  programId: string;
  detail: ReturnType<typeof useProgramPeerSession>;
}) {
  const t = useTranslations("programReport.peerSessions.detail");
  const navigation = useProgramNavigation(programId);
  if (detail.isPending) {
    return (
      <p role="status" className="text-[12.5px] text-[#858c96]">
        {t("loading")}
      </p>
    );
  }
  if (!detail.data) {
    return (
      <div role="alert" className="text-[12.5px] text-[#d9464b]">
        <p>{t("loadFailed")}</p>
        <button
          type="button"
          onClick={() => void detail.refetch()}
          className="mt-1 font-medium text-[#1b7fd1] hover:underline"
        >
          {t("retry")}
        </button>
      </div>
    );
  }
  const { report, reportId } = detail.data;
  if (report === PeerSessionReportState.Readable && reportId) {
    return (
      <Link
        href={navigation.resolveHref(
          peerMeetingReportHref(programId, reportId),
        )}
        className="inline-flex text-[13px] font-medium text-[#1b7fd1] hover:underline"
      >
        {t("openReport")}
      </Link>
    );
  }
  // A readable report without its id can't be opened; it is said as not sent rather than guessed at.
  const shown =
    report === PeerSessionReportState.Readable
      ? PeerSessionReportState.NotSent
      : report;
  return (
    <p className="text-[12.5px] text-[#676e78]">{t(`reports.${shown}`)}</p>
  );
}
