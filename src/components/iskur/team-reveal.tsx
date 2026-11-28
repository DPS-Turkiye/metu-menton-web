"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { InitialsAvatar } from "@/components/ia/initials-avatar";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import { IskurChannelRows } from "@/components/iskur/iskur-channels-card";
import { IskurTeamChangeRequest } from "@/components/iskur/team-change-request";
import { SectionHeader } from "@/components/student/ia/ui";
import { useIskurChannelMenu } from "@/hooks/use-iskur-channels";
import { useIskurTeamReveal } from "@/hooks/use-iskur-team-reveal";
import type {
  IskurPersonRef,
  IskurTeamMember,
} from "@/interfaces/iskur-onboarding";
import { ISKUR_MESSAGES_HREF } from "@/lib/iskur-channels";
import { ISKUR_ONBOARDING_HREF } from "@/lib/iskur-onboarding";
import { ISKUR_TEAM_HREF } from "@/lib/iskur-tasks";

/**
 * Before a placement, the intern's form step on Ana Sayfa: a reminder while the form is not sent, then the wait for
 * the coordinator. Nothing once they are placed, or for someone who is not an İŞKUR intern.
 */
export function IskurTeamStatus() {
  const t = useTranslations("iskurOnboarding.reveal");
  const { reveal } = useIskurTeamReveal();
  if (!reveal || reveal.placement) return null;
  if (!reveal.onboardingSubmitted) {
    // TEST UI: placeholder until the design team's screen; replace when it arrives.
    return (
      <div data-tour="iskur-placement">
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 flex-col gap-1">
            <p className="type-title-card text-text-primary">
              {t("reminderTitle")}
            </p>
            <p className="type-body-sm text-text-secondary">
              {t("reminderBody")}
            </p>
          </div>
          <Button href={ISKUR_ONBOARDING_HREF}>{t("reminderAction")}</Button>
        </Card>
      </div>
    );
  }
  // TEST UI: placeholder until the design team's screen; replace when it arrives.
  return (
    <div data-tour="iskur-placement">
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-col gap-1">
          <p className="type-title-card text-text-primary">
            {t("waitingTitle")}
          </p>
          <p className="type-body-sm text-text-secondary">{t("waitingBody")}</p>
        </div>
        <Button variant={ButtonVariant.Secondary} href={ISKUR_ONBOARDING_HREF}>
          {t("waitingAction")}
        </Button>
      </Card>
    </div>
  );
}

/**
 * "Ekibim" in the home's side column (Figma 6.1), carrying what 5.7 tells a placed intern: the placement's status,
 * the team and its people, the channels the placement opened, then "Ekip değişikliği". Nothing before a placement.
 */
export function IskurTeamCard() {
  const t = useTranslations("iskurOnboarding.reveal");
  const tCard = useTranslations("iskurChannels.card");
  const tDays = useTranslations("iskurOnboarding.days");
  const team = useIskurTeamReveal();
  const { channels } = useIskurChannelMenu();
  const placement = team.placement;
  if (!placement || !team.intro) return null;

  return (
    <>
      <section
        aria-labelledby="iskur-team-card"
        data-tour="iskur-team"
        className="flex flex-col gap-4"
      >
        <SectionHeader
          id="iskur-team-card"
          title={tCard("title")}
          action={{ href: ISKUR_TEAM_HREF, label: t("teamPage") }}
        />
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        <Card className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <StatusBadge
                tone={
                  team.provisional ? StatusTone.Warning : StatusTone.Success
                }
              >
                {team.provisional
                  ? placement.trialWeek === null
                    ? t("provisionalNoWeek")
                    : t("provisional", { week: placement.trialWeek })
                  : t("final")}
              </StatusBadge>
              <StatusBadge tone={StatusTone.Neutral}>
                {t("unitChip", { unit: placement.unit.name })}
              </StatusBadge>
            </div>
            <p className="type-title-card text-text-primary">
              {placement.team.name}
            </p>
            <p className="type-body-sm text-text-secondary">
              {team.intro.key === "introMember"
                ? t("introMember", { leader: team.intro.leader })
                : t(team.intro.key)}
            </p>
            {placement.commonDays.length > 0 ? (
              <p className="type-caption text-text-muted">
                {t("commonDays", {
                  days: placement.commonDays
                    .map((day) => tDays(`long.${day}`))
                    .join(", "),
                })}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
            <h3 className="type-label text-text-primary">
              {t("teamTitle", { count: placement.team.people.length })}
            </h3>
            {team.groups.map((group) => (
              <div
                key={group.leader?.userId ?? "unled"}
                className="flex flex-col gap-2"
              >
                {group.leader ? (
                  <div className="flex items-center gap-3">
                    <InitialsAvatar
                      personId={group.leader.userId}
                      name={group.leader.fullName}
                      large
                    />
                    <div className="flex min-w-0 flex-col">
                      <p className="type-label text-text-primary">
                        <PersonName person={group.leader} />
                      </p>
                      <p className="type-caption text-text-muted">
                        {t("leaderLine", { count: group.members.length })}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="type-label-sm text-text-secondary">
                    {t("unled")}
                  </p>
                )}
                {group.members.length > 0 ? (
                  <ul className="flex flex-wrap gap-x-4 gap-y-2">
                    {group.members.map((member) => (
                      <li
                        key={member.userId}
                        className="flex items-center gap-2"
                      >
                        <InitialsAvatar
                          personId={member.userId}
                          name={member.fullName}
                        />
                        <span
                          className={`type-body-sm ${member.me ? "text-text-primary" : "text-text-secondary"}`}
                        >
                          <PersonName person={member} />
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 border-t border-border-subtle pt-4">
            <h3 className="type-label text-text-primary">{t("channels")}</h3>
            {channels.length > 0 ? (
              <IskurChannelRows channels={channels} className="-mx-3" />
            ) : (
              <p className="type-body-sm text-text-secondary">
                {t("channelsOpen")}
              </p>
            )}
            <div>
              <Button
                href={ISKUR_MESSAGES_HREF}
                variant={ButtonVariant.Secondary}
                size={ButtonSize.Small}
              >
                {t("channelsAction")}
              </Button>
            </div>
          </div>
        </Card>
      </section>
      <IskurTeamChangeRequest />
    </>
  );
}

function PersonName({ person }: { person: IskurTeamMember }) {
  const t = useTranslations("iskurOnboarding.reveal");
  return person.me ? t("me", { name: person.fullName }) : person.fullName;
}

/**
 * "Kime sorarım?" (Figma 5.7) in the home's main column: who answers what, as the placement names them; two rows to
 * a line where the column is wide enough. Nothing before a placement.
 */
export function IskurAskCard() {
  const t = useTranslations("iskurOnboarding.reveal");
  const { placement } = useIskurTeamReveal();
  if (!placement) return null;
  const leader = placement.myLeader;
  const coordinator = placement.unit.coordinator;
  return (
    <Card labelledBy="iskur-ask" className="flex flex-col gap-2">
      <h2 id="iskur-ask" className="type-h4 text-text-primary">
        {t("ask")}
      </h2>
      <ul className="grid gap-x-6 md:grid-cols-2">
        <Ask
          question={t("askDaily")}
          person={leader}
          who={(name) => t("askDailyWho", { name })}
        />
        <Ask
          question={t("askOtherTeam")}
          person={leader}
          who={(name) => t("askOtherTeamWho", { name })}
        />
        <Ask
          question={t("askAttendance")}
          person={coordinator}
          coordinator
          who={(name) => t("askAttendanceWho", { name })}
        />
        <Ask
          question={t("askPersonal")}
          person={coordinator}
          coordinator
          who={(name) => t("askPersonalWho", { name })}
        />
        <Ask
          question={t("askMentoring")}
          person={null}
          who={() => null}
          nobody={t("askMentoringWho")}
        />
      </ul>
    </Card>
  );
}

function Ask({
  question,
  person,
  who,
  coordinator = false,
  nobody,
}: {
  question: string;
  person: IskurPersonRef | null;
  who: (name: string) => ReactNode;
  coordinator?: boolean;
  /** Shown instead of a name when the line names a role, not a person. */
  nobody?: string;
}) {
  const t = useTranslations("iskurOnboarding.reveal");
  return (
    <li className="flex items-center gap-3 border-t border-border-subtle py-3">
      {person ? (
        <InitialsAvatar personId={person.userId} name={person.fullName} large />
      ) : null}
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="type-label text-text-primary">{question}</p>
        <p className="type-caption text-text-muted">
          {person
            ? who(person.fullName)
            : (nobody ?? t(coordinator ? "noCoordinator" : "noLeader"))}
        </p>
      </div>
    </li>
  );
}
