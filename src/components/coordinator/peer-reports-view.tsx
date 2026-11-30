"use client";

// TEST UI: the Revised pages leave the coordinator's screens out, so this follows the coordinator workspace's own
// list style until the design team draws it; replace it when that arrives.
import { ChevronRight, LifeBuoy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import { ProgramDetailFrame } from "@/components/coordinator/program-detail-frame";
import { Card } from "@/components/ia/card";
import { ChipSelect, ToggleChip } from "@/components/ia/filter-chip";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import { ReportStatusPill } from "@/components/student/reports/report-status-pill";
import { usePeerReportReview } from "@/hooks/use-peer-report-review";
import { useProgramNavigation } from "@/hooks/use-program-navigation";
import { useReportDayLabel } from "@/hooks/use-report-format";
import {
  PeerReportKind,
  type PeerReviewQueueItem,
} from "@/interfaces/peer-report-review";
import { ProgramFeature } from "@/interfaces/program";
import { ProgramTab } from "@/lib/coordinator-program-detail";
import { peerReportBadge } from "@/lib/peer-reports";
import { openFeaturesOf } from "@/lib/program-features";
import { formatDateTime } from "@/lib/utils";
import {
  ALL_UNITS,
  ReviewStatusFilter,
  type ReviewUnitGroup,
} from "@/types/peer-report-review";

type Review = ReturnType<typeof usePeerReportReview>;

/** Raporlar (ODTÜ): the program's sent peer-mentor reports, by İŞKUR unit, each opening read-only. */
export function PeerReportsView({ programId }: { programId: string }) {
  return (
    <ProgramDetailFrame programId={programId} tab={ProgramTab.Reports}>
      {(detail) => (
        <ReportsBody
          programId={programId}
          hasIskur={openFeaturesOf(detail.program).includes(
            ProgramFeature.Iskur,
          )}
        />
      )}
    </ProgramDetailFrame>
  );
}

function ReportsBody({
  programId,
  hasIskur,
}: {
  programId: string;
  hasIskur: boolean;
}) {
  const t = useTranslations("iaCoordinator.peerReports");
  const navigation = useProgramNavigation(programId);
  const review = usePeerReportReview(
    programId,
    hasIskur,
    navigation.resolveHref,
  );
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h2 className="type-h3 text-text-primary">{t("title")}</h2>
          <p className="mt-1 type-body-sm text-text-secondary">
            {t("subtitle")}
          </p>
        </div>
        <Link
          href={`${navigation.baseHref}/report`}
          className="inline-flex items-center gap-1 type-label-sm text-text-link hover:underline"
        >
          {t("programNumbers")}
          <ChevronRight aria-hidden className="size-4" strokeWidth={1.5} />
        </Link>
      </header>
      <ReportsContent review={review} />
    </div>
  );
}

function ReportsContent({ review }: { review: Review }) {
  const t = useTranslations("iaCoordinator.peerReports");
  if (review.loading) {
    return (
      <p role="status" className="type-body-sm text-text-muted">
        {t("loading")}
      </p>
    );
  }
  if (review.error) {
    return (
      <InlineAlert tone={StatusTone.Error} title={t("loadFailed")}>
        <button
          type="button"
          onClick={review.retry}
          className="mt-2 type-label-sm text-text-link hover:underline"
        >
          {t("retry")}
        </button>
      </InlineAlert>
    );
  }
  if (review.total === 0) return <EmptyLine text={t("emptyAll")} />;
  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="type-label text-text-primary">
          {t("waiting", { count: review.waiting })}
        </p>
        <p className="type-body-sm text-text-muted">{t("autoApprove")}</p>
      </div>
      <Filters review={review} />
      {review.unitsFailed ? (
        <InlineAlert tone={StatusTone.Warning}>{t("unitsFailed")}</InlineAlert>
      ) : null}
      {review.groups.length === 0 ? (
        <EmptyLine text={t("empty")} />
      ) : (
        review.groups.map((group) => (
          <UnitGroup
            key={group.unit?.id ?? ALL_UNITS}
            group={group}
            review={review}
          />
        ))
      )}
    </>
  );
}

function Filters({ review }: { review: Review }) {
  const t = useTranslations("iaCoordinator.peerReports");
  const unitOptions = [
    { value: ALL_UNITS, label: t("allUnits") },
    ...review.units.map((unit) => ({ value: unit.id, label: unit.name })),
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={t("statusLabel")}
        className="flex flex-wrap gap-2"
      >
        {Object.values(ReviewStatusFilter).map((status) => (
          <ToggleChip
            key={status}
            label={t(`statuses.${status}`)}
            pressed={review.status === status}
            onToggle={() => review.setStatus(status)}
          />
        ))}
      </div>
      {review.units.length > 0 ? (
        <ChipSelect
          label={t("unitLabel")}
          value={review.unitId}
          options={unitOptions}
          onChange={review.setUnitId}
        />
      ) : null}
    </div>
  );
}

function UnitGroup({
  group,
  review,
}: {
  group: ReviewUnitGroup;
  review: Review;
}) {
  const t = useTranslations("iaCoordinator.peerReports");
  const headingId = `peer-reports-unit-${group.unit?.id ?? "none"}`;
  return (
    <Card labelledBy={headingId} compact>
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1 pb-3">
        <div>
          <h3 id={headingId} className="type-h4 text-text-primary">
            {group.unit?.name ?? t("noUnit")}
          </h3>
          {group.unit ? null : (
            <p className="type-caption text-text-muted">{t("noUnitHint")}</p>
          )}
        </div>
        <p className="type-body-sm text-text-muted">
          {t("groupCount", { count: group.items.length })}
          {group.waiting > 0
            ? ` · ${t("groupWaiting", { count: group.waiting })}`
            : null}
        </p>
      </div>
      <ul className="divide-y divide-border-default border-t border-border-default">
        {group.items.map((item) => (
          <ReportRow
            key={`${item.kind}-${item.id}`}
            item={item}
            review={review}
          />
        ))}
      </ul>
    </Card>
  );
}

function ReportRow({
  item,
  review,
}: {
  item: PeerReviewQueueItem;
  review: Review;
}) {
  const t = useTranslations("iaCoordinator.peerReports");
  const locale = useLocale();
  const dayLabel = useReportDayLabel();
  const kind = t(`kinds.${item.kind}`);
  const day =
    item.kind === PeerReportKind.Weekly
      ? t("weekOf", { day: dayLabel(item.day) })
      : dayLabel(item.day);
  const mentor = item.mentorName ?? t("unknownMentor");
  const badge = peerReportBadge(item.status);
  return (
    <li>
      <Link
        href={review.hrefOf(item.kind, item.id)}
        aria-label={t("open", { mentor, kind, day })}
        className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-1 py-3 hover:bg-background-subtle focus-visible:outline-2 focus-visible:outline-border-selected"
      >
        <div className="min-w-0 flex-1 basis-60">
          <p className="type-label text-text-primary">
            {mentor} · {kind}
          </p>
          <p className="type-body-sm text-text-secondary">
            {day}
            {item.menteeName
              ? ` · ${t("mentee", { name: item.menteeName })}`
              : null}
          </p>
        </div>
        {item.coordinatorSupportNeeded ? (
          <StatusBadge
            tone={StatusTone.Warning}
            icon={
              <LifeBuoy aria-hidden className="size-3.5" strokeWidth={1.5} />
            }
          >
            {t("support")}
          </StatusBadge>
        ) : null}
        {badge ? <ReportStatusPill badge={badge} /> : null}
        <span className="type-caption text-text-muted">
          {t("submitted", { date: formatDateTime(item.submittedAt, locale) })}
        </span>
        <ChevronRight
          aria-hidden
          className="size-4 text-text-muted"
          strokeWidth={1.5}
        />
      </Link>
    </li>
  );
}

function EmptyLine({ text }: { text: string }) {
  return (
    <p className="rounded-card border border-dashed border-border-default px-6 py-10 text-center type-body-sm text-text-secondary">
      {text}
    </p>
  );
}
