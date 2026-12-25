"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { ArrowRight, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import {
  Avatar,
  EmptyNote,
  FilterPills,
  QueryNotice,
  ScrollTable,
  SearchField,
  StatusChip,
} from "@/components/admin/admin-ui";
import { PeerHandMatchDialog } from "@/components/coordinator/peer-hand-match-dialog";
import { PeerMatchDrawer } from "@/components/coordinator/peer-match-drawer";
import { PeerSessionStateChip } from "@/components/coordinator/peer-session-state-chip";
import { PillSelect } from "@/components/coordinator/pill-select";
import { useCoordinatorPeerMatchList } from "@/hooks/use-coordinator-peer-matches";
import type { CoordinatorPeerMatch } from "@/interfaces/coordinator-peer-match";
import { peerMatchSessionSummary } from "@/lib/coordinator-peer-matches";
import { formatDateTime, formatShortDate, initials } from "@/lib/utils";
import {
  PeerMatchFilter,
  PeerMatchSessionKind,
} from "@/types/coordinator-peer-matches";

const GRID =
  "grid grid-cols-[minmax(260px,2.4fr)_minmax(140px,1.2fr)_minmax(220px,1.8fr)_110px_100px] items-center gap-4";

/** Akran eşleşmeleri: the peer matches of the coordinator's programs, with their next or last session. */
export function CoordinatorPeerMatchesView({
  filterParam = null,
  programParam = null,
}: {
  filterParam?: string | null;
  programParam?: string | null;
}) {
  const t = useTranslations("coordinatorPeerMatches");
  const list = useCoordinatorPeerMatchList(filterParam, programParam);

  return (
    <div className="space-y-6">
      <p className="max-w-[640px] text-[12.5px] text-[#676e78]">{t("hint")}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills
          value={list.filter}
          onChange={list.setFilter}
          options={Object.values(PeerMatchFilter).map((id) => ({
            id,
            label: t(`filters.${id}`, { count: list.counts[id] }),
          }))}
        />
        <div className="flex flex-wrap items-center gap-2">
          <SearchField
            value={list.search}
            onChange={list.setSearch}
            placeholder={t("search")}
          />
          {list.canHandMatch ? (
            <button
              type="button"
              onClick={list.openHandMatch}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#22262b] px-4 text-[12.5px] font-medium text-white"
            >
              <Plus aria-hidden className="size-3.5" />
              {t("newMatch")}
            </button>
          ) : null}
          <PillSelect
            label={t("program")}
            value={list.programId ?? ""}
            onChange={(value) => list.setProgramId(value || null)}
            options={[
              { value: "", label: t("allPrograms") },
              ...list.programOptions.map((program) => ({
                value: program.id,
                label: program.name,
              })),
            ]}
          />
        </div>
      </div>

      <QueryNotice isLoading={list.query.isLoading} error={list.query.error} />
      {list.query.data ? (
        <ScrollTable>
          <div
            className={`${GRID} border-b border-[#eef0f2] px-7 py-4 text-[12.5px] text-[#676e78]`}
          >
            <span>{t("columns.pair")}</span>
            <span>{t("columns.category")}</span>
            <span>{t("columns.session")}</span>
            <span>{t("columns.matchedAt")}</span>
            <span className="sr-only">{t("columns.action")}</span>
          </div>
          {list.visible.length === 0 ? (
            <EmptyNote>{t("empty")}</EmptyNote>
          ) : (
            <ul>
              {list.visible.map((match) => (
                <PeerMatchRow
                  key={match.requestId}
                  match={match}
                  onOpen={() => list.open(match.requestId)}
                />
              ))}
            </ul>
          )}
          {list.hasMore ? (
            <div className="flex justify-end px-7 py-4">
              <button
                type="button"
                onClick={list.showMore}
                className="inline-flex items-center gap-1 text-[13px] text-[#676e78]"
              >
                {t("loadMore")} <ArrowRight aria-hidden className="size-3.5" />
              </button>
            </div>
          ) : null}
        </ScrollTable>
      ) : null}

      {list.handMatchOpen ? (
        <PeerHandMatchDialog
          programOptions={list.programOptions}
          initialProgramId={
            list.programId ?? list.programOptions[0]?.id ?? null
          }
          onClose={list.closeHandMatch}
        />
      ) : null}
      {list.selected ? (
        <PeerMatchDrawer
          key={list.selected.requestId}
          match={list.selected}
          onClose={list.close}
        />
      ) : null}
    </div>
  );
}

function PeerMatchRow({
  match,
  onOpen,
}: {
  match: CoordinatorPeerMatch;
  onOpen: () => void;
}) {
  const t = useTranslations("coordinatorPeerMatches");
  const tTopic = useTranslations("peerTopics");
  const locale = useLocale();
  const pair = `${match.mentor.name} ↔ ${match.mentee.name}`;
  const summary = peerMatchSessionSummary(match);

  return (
    <li
      className={`${GRID} border-b border-[#f0f2f4] px-7 py-3.5 last:border-0`}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex -space-x-1.5">
          <Avatar
            initials={initials(match.mentor.name)}
            personId={match.mentor.id}
            tone="blue"
          />
          <Avatar
            initials={initials(match.mentee.name)}
            personId={match.mentee.id}
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] text-[#22262b]">
            {pair}
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-[#858c96]">
            <span className="truncate">{match.programName}</span>
            {match.ended ? (
              <StatusChip tone="neutral">{t("ended")}</StatusChip>
            ) : null}
            {match.matchedByCoordinator ? (
              <StatusChip tone="blue">{t("matchedByCoordinator")}</StatusChip>
            ) : null}
          </span>
        </span>
      </span>
      <span className="min-w-0">
        {match.category ? (
          <StatusChip tone="orange">{tTopic(match.category)}</StatusChip>
        ) : (
          <span className="text-[#aeb4bc]">—</span>
        )}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-2 text-[13px] text-[#22262b]">
        {summary.kind === PeerMatchSessionKind.None ? (
          match.proposedAt ? (
            <span className="text-[#676e78]">
              {t("awaitingTime", {
                when: formatDateTime(match.proposedAt, locale),
              })}
            </span>
          ) : (
            <span className="text-[#aeb4bc]">{t("none")}</span>
          )
        ) : (
          <>
            <span>
              {t(summary.kind === PeerMatchSessionKind.Next ? "next" : "last", {
                when: formatDateTime(summary.session.scheduledAt, locale),
              })}
            </span>
            <PeerSessionStateChip state={summary.session.state} />
          </>
        )}
      </span>
      <span className="text-[13px] text-[#676e78]">
        {match.matchedAt ? formatShortDate(match.matchedAt, locale) : "—"}
      </span>
      <span className="flex justify-end">
        <button
          type="button"
          onClick={onOpen}
          aria-label={t("reviewLabel", { pair })}
          className="inline-flex h-9 items-center rounded-full border border-[#e9ecef] bg-white px-4 text-[12.5px] font-medium text-[#22262b]"
        >
          {t("review")}
        </button>
      </span>
    </li>
  );
}
