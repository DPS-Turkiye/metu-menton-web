"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ProfilePictureLink } from "@/components/people/profile-picture-link";
import {
  InitialsAvatar,
  RequestStatusBadge,
  Tag,
} from "@/components/student/iskur-ui";
import { useOdtuUnitName } from "@/hooks/use-odtu-unit-name";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import type { PeerMentoringRequest } from "@/interfaces/peer-mentoring";
import { formatProposedTime, heldProposedTime } from "@/lib/peer-mentoring";
import { requestMenteeHref } from "@/lib/peer-profile-links";
import { formatDateTime, initials } from "@/lib/utils";

/** A received request, or the mentorship it became: who asked, about what, and the actions under it. */
export function PeerRequestCard({
  request,
  linked = true,
  children,
}: {
  request: PeerMentoringRequest;
  /** Off on the mentee's own page, where their picture would open itself. */
  linked?: boolean;
  children?: ReactNode;
}) {
  const unitName = useOdtuUnitName();
  const t = useTranslations("iaIskur.give.requests");
  const tTopic = useTranslations("peerTopics");
  const locale = useLocale();
  const date = formatDateTime(request.createdAt, locale);
  const proposed = heldProposedTime(request);
  return (
    <article
      aria-label={request.mentee.fullName}
      className="flex flex-col gap-3 rounded-2xl border border-border-default bg-background-surface p-5"
    >
      <div className="flex flex-wrap items-center gap-4 sm:px-5 sm:py-4">
        <ProfilePictureLink
          href={linked ? requestMenteeHref(request) : null}
          name={request.mentee.fullName}
        >
          <InitialsAvatar
            personId={request.mentee.userId}
            initials={initials(request.mentee.fullName)}
          />
        </ProfilePictureLink>
        <div className="flex min-w-0 flex-1 basis-[calc(100%-56px)] flex-col gap-1 sm:basis-0">
          <p className="truncate type-label-lg text-text-primary">
            {request.mentee.fullName}
          </p>
          <p className="type-body-sm text-text-muted">
            {request.mentee.department
              ? t("sentAtFrom", {
                  department: unitName(request.mentee.department),
                  date,
                })
              : t("sentAt", { date })}
          </p>
        </div>
        {request.status === MentorshipRequestStatus.Pending ? null : (
          <RequestStatusBadge status={request.status} />
        )}
        <Tag>{tTopic(request.category)}</Tag>
      </div>
      <p className="type-body break-words text-text-secondary">
        {t("quote", { message: request.message })}
      </p>
      {proposed ? (
        <p className="type-body-sm text-text-secondary">
          {t("proposed", { time: formatProposedTime(proposed, locale) })}
        </p>
      ) : null}
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      {request.format ? (
        <p className="type-body-sm text-text-secondary">
          {t(`format.${request.format}`)}
        </p>
      ) : null}
      {children}
    </article>
  );
}
