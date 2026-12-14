"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { CalendarClock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { PeerSuggestTimeDialog } from "@/components/student/peer-suggest-time-dialog";
import {
  usePeerSessionProposals,
  type PeerSessionProposals as Proposals,
} from "@/hooks/use-peer-session-proposals";
import type { MeetingProposal } from "@/interfaces/meeting-proposal";
import { MAX_PROPOSAL_AGENDA, proposalWhen } from "@/lib/meeting-proposals";

/** The session times proposed for the student's peer matches; hidden when none is waiting. */
export function PeerSessionProposals() {
  const t = useTranslations("peerSessionProposals");
  const proposals = usePeerSessionProposals();
  if (!proposals.proposals.length) return null;
  return (
    <section
      aria-labelledby="peer-session-proposals-title"
      className="flex flex-col gap-4 rounded-2xl border border-border-strong bg-background-surface p-4 sm:p-6"
    >
      <h2
        id="peer-session-proposals-title"
        className="flex items-center gap-2 type-h4 text-text-primary"
      >
        <CalendarClock aria-hidden className="size-5" strokeWidth={1.5} />
        {t("title")}
      </h2>
      {proposals.error ? (
        <p role="alert" className="type-body-sm text-text-danger">
          {proposals.error.message}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {proposals.proposals.map((proposal) => (
          <ProposalItem
            key={proposal.id}
            proposal={proposal}
            proposals={proposals}
          />
        ))}
      </ul>
      {proposals.suggesting?.mentorshipRequestId ? (
        <PeerSuggestTimeDialog
          requestId={proposals.suggesting.mentorshipRequestId}
          onClose={proposals.closeSuggest}
        />
      ) : null}
    </section>
  );
}

function ProposalItem({
  proposal,
  proposals,
}: {
  proposal: MeetingProposal;
  proposals: Proposals;
}) {
  const t = useTranslations("peerSessionProposals");
  const locale = useLocale();
  const declining = proposals.decliningId === proposal.id;
  const side = (acceptedAt: string | null) =>
    acceptedAt ? t("accepted") : t("awaiting");
  const mentee = proposal.menteeName ?? proposal.organizationName;
  const reasonId = `peer-proposal-reason-${proposal.id}`;
  const summaryId = `peer-proposal-${proposal.id}`;
  return (
    <li className="flex flex-col gap-3 rounded-xl bg-background-subtle px-4 py-3">
      <div id={summaryId}>
        <p className="type-label text-text-primary">
          {t("pair", { mentor: proposal.mentorName, mentee })}
        </p>
        <p className="type-body-sm text-text-primary">
          {t("when", {
            when: proposalWhen(proposal, locale),
            minutes: proposal.durationMinutes,
          })}
        </p>
        <p className="type-caption text-text-muted">
          {[
            proposal.proposedByName
              ? t("proposedBy", { name: proposal.proposedByName })
              : null,
            proposal.agenda,
            t("sides", {
              mentor: side(proposal.mentorAcceptedAt),
              mentee: side(proposal.teamAcceptedAt),
            }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {declining ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            proposals.confirmDecline();
          }}
        >
          <label htmlFor={reasonId} className="type-label-sm text-text-primary">
            {t("reasonLabel")}
          </label>
          <textarea
            id={reasonId}
            value={proposals.reason}
            onChange={(event) => proposals.setReason(event.target.value)}
            placeholder={t("reasonPlaceholder")}
            maxLength={MAX_PROPOSAL_AGENDA}
            rows={2}
            className="w-full rounded-xl border border-border-default bg-background-surface px-3 py-2 type-body-sm outline-none focus-visible:border-border-selected"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size={ButtonSize.Small}
              disabled={proposals.declining}
            >
              {t("sendDecline")}
            </Button>
            <Button
              size={ButtonSize.Small}
              variant={ButtonVariant.Ghost}
              onClick={proposals.cancelDecline}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {proposal.canRespond ? (
            <>
              <Button
                size={ButtonSize.Small}
                aria-describedby={summaryId}
                onClick={() => proposals.accept(proposal.id)}
                disabled={proposals.accepting === proposal.id}
              >
                {t("accept")}
              </Button>
              <Button
                size={ButtonSize.Small}
                variant={ButtonVariant.Secondary}
                aria-describedby={summaryId}
                onClick={() => proposals.startDecline(proposal.id)}
              >
                {t("decline")}
              </Button>
            </>
          ) : null}
          <Button
            size={ButtonSize.Small}
            variant={ButtonVariant.Ghost}
            aria-describedby={summaryId}
            onClick={() => proposals.startSuggest(proposal.id)}
          >
            {t("suggest")}
          </Button>
        </div>
      )}
    </li>
  );
}
