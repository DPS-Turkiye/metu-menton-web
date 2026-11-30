// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useRef, type ReactNode } from "react";

import { QueryNotice } from "@/components/admin/admin-ui";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { ToggleChip } from "@/components/ia/filter-chip";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import { StepPills } from "@/components/ia/step-pills";
import { BackButton } from "@/components/student/ia/back-button";
import { Chip, SectionHeader } from "@/components/student/ia/ui";
import { CATEGORY_ART } from "@/components/student/iskur-ui";
import { RecommendedCard } from "@/components/student/peer-mentor-directory";
import { usePeerMatch, usePeerMatchResults } from "@/hooks/use-peer-match";
import {
  PEER_MATCH_NEEDS,
  PEER_MATCH_STEPS,
  peerMatchHref,
} from "@/lib/peer-match";
import { STUDENT_PEER_MENTORING_HREF } from "@/lib/student-features";
import {
  PeerMatchStep,
  PeerRequestAvailability,
  type PeerMatchAnswers,
} from "@/types/iskur-student";

type Match = ReturnType<typeof usePeerMatch>;

/** "Bana uygun mentoru bul": three short questions, then up to five mentors with why each one was suggested. */
export function PeerMatchView() {
  const match = usePeerMatch();
  return match.answers ? (
    <MatchResults match={match} answers={match.answers} />
  ) : (
    <MatchQuestions match={match} />
  );
}

/** Each screen's heading; a new one takes the focus, so keyboard and screen-reader users land on it. */
function ScreenHeading({
  id,
  screen,
  takesFocus,
  children,
}: {
  id?: string;
  /** Changes with every screen this heading opens. */
  screen: string;
  /** Not on arrival from another page, where the browser's own place is right. */
  takesFocus: boolean;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(takesFocus ? null : screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    heading.current?.focus();
  }, [screen]);
  return (
    <h1
      ref={heading}
      id={id}
      tabIndex={-1}
      className="type-h2 text-text-primary outline-none"
    >
      {children}
    </h1>
  );
}

const QUESTION_ID = "peer-match-question";

function MatchQuestions({ match }: { match: Match }) {
  const t = useTranslations("iaIskur.take.match");
  const tDiscover = useTranslations("iaIskur.take.discover");
  return (
    <div className="space-y-6">
      <BackButton href={STUDENT_PEER_MENTORING_HREF}>{t("back")}</BackButton>
      <QueryNotice isLoading={match.isLoading} error={match.error} />
      {match.noActiveCategories ? (
        <InlineAlert tone={StatusTone.Info}>
          {tDiscover("noCategories")}
        </InlineAlert>
      ) : null}
      {match.categories.length > 0 && !match.isLoading ? (
        <form
          className="flex max-w-[880px] flex-col gap-7"
          onSubmit={(event) => {
            event.preventDefault();
            match.next();
          }}
        >
          <div className="flex flex-col gap-4">
            <p className="type-overline text-text-muted uppercase">
              {t("title")} ·{" "}
              {t("progress", {
                number: match.stepIndex + 1,
                total: PEER_MATCH_STEPS.length,
              })}
            </p>
            <StepPills
              label={t("stepsLabel")}
              currentIndex={match.stepIndex}
              steps={PEER_MATCH_STEPS.map((step) => ({
                key: step,
                label: t(`steps.${step}`),
              }))}
            />
          </div>
          <header className="flex flex-col gap-2">
            <ScreenHeading
              id={QUESTION_ID}
              screen={match.step}
              takesFocus={match.moved}
            >
              {t(`${match.step}.title`)}
            </ScreenHeading>
            <p className="type-body text-text-secondary">
              {t(`${match.step}.subtitle`)}
            </p>
          </header>
          {match.step === PeerMatchStep.Topic ? (
            <TopicQuestion match={match} />
          ) : null}
          {match.step === PeerMatchStep.Need ? (
            <NeedQuestion match={match} />
          ) : null}
          {match.step === PeerMatchStep.When ? (
            <WhenQuestion match={match} />
          ) : null}
          {match.stepError ? (
            <InlineAlert tone={StatusTone.Error} title={match.stepError} />
          ) : null}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
            {match.isFirst ? (
              <span />
            ) : (
              <Button variant={ButtonVariant.Ghost} onClick={match.back}>
                {t("prev")}
              </Button>
            )}
            <Button type="submit">
              {match.isLast ? t("submit") : t("next")}
            </Button>
          </footer>
        </form>
      ) : null}
    </div>
  );
}

/** One answer of a question: a native radio, so arrow keys and screen readers work as in any form. */
function AnswerCard({
  name,
  label,
  checked,
  onChoose,
  art,
}: {
  name: string;
  label: string;
  checked: boolean;
  onChoose: () => void;
  art?: { src: string; width: number; height: number };
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border bg-background-surface transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-selected ${
        art ? "min-h-[84px] px-4 py-3" : "min-h-[60px] px-5 py-4"
      } ${
        checked
          ? "border-brand-odtu-primary"
          : "border-border-default hover:bg-background-subtle"
      }`}
    >
      <input
        type="radio"
        name={name}
        className="sr-only"
        checked={checked}
        onChange={onChoose}
      />
      {art ? (
        <Image
          src={art.src}
          alt=""
          width={art.width}
          height={art.height}
          className="size-12 shrink-0 object-contain"
        />
      ) : null}
      <span className="min-w-0 flex-1 type-label text-text-primary">
        {label}
      </span>
      <span
        aria-hidden
        className={`grid size-5 shrink-0 place-items-center rounded-full border ${
          checked ? "border-brand-odtu-primary" : "border-border-control"
        }`}
      >
        {checked ? (
          <span className="size-2.5 rounded-full bg-brand-odtu-primary" />
        ) : null}
      </span>
    </label>
  );
}

function TopicQuestion({ match }: { match: Match }) {
  const t = useTranslations("iaIskur.take.match.topic");
  const tTopic = useTranslations("peerTopics");
  const tSubTopic = useTranslations("studentProfileCompletion.subtopics");
  return (
    <div className="flex flex-col gap-6">
      <div
        role="radiogroup"
        aria-labelledby={QUESTION_ID}
        className="grid gap-3 sm:grid-cols-2"
      >
        {match.categories.map((category) => (
          <AnswerCard
            key={category}
            name="peer-match-topic"
            label={tTopic(category)}
            checked={match.draft.topic === category}
            onChoose={() => match.setTopic(category)}
            art={CATEGORY_ART[category]}
          />
        ))}
      </div>
      {match.fromProfile ? (
        <p className="type-body-sm text-text-muted">{t("fromProfile")}</p>
      ) : null}
      {match.subTopics.length > 0 ? (
        <div
          role="group"
          aria-labelledby="peer-match-sub-topics"
          className="flex flex-col gap-3"
        >
          <h2
            id="peer-match-sub-topics"
            className="type-label text-text-primary"
          >
            {t("subTopics")}
          </h2>
          <div className="flex flex-wrap gap-2">
            {match.subTopics.map((sub) => (
              <ToggleChip
                key={sub.id}
                label={tSubTopic(sub.labelKey)}
                pressed={match.draft.subTopics.includes(sub.id)}
                onToggle={() => match.toggleSubTopic(sub.id)}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NeedQuestion({ match }: { match: Match }) {
  const t = useTranslations("iaIskur.take.match.need");
  return (
    <div
      role="radiogroup"
      aria-labelledby={QUESTION_ID}
      className="flex flex-col gap-3"
    >
      {PEER_MATCH_NEEDS.map((need) => (
        <AnswerCard
          key={need}
          name="peer-match-need"
          label={t(`options.${need}`)}
          checked={match.draft.need === need}
          onChoose={() => match.setNeed(need)}
        />
      ))}
      <AnswerCard
        name="peer-match-need"
        label={t("unsure")}
        checked={match.draft.need === null}
        onChoose={() => match.setNeed(null)}
      />
    </div>
  );
}

function WhenQuestion({ match }: { match: Match }) {
  const t = useTranslations("iaIskur.take.match.when");
  return (
    <div
      role="radiogroup"
      aria-labelledby={QUESTION_ID}
      className="flex flex-col gap-3"
    >
      <AnswerCard
        name="peer-match-when"
        label={t("week")}
        checked={match.draft.thisWeek}
        onChoose={() => match.setThisWeek(true)}
      />
      <AnswerCard
        name="peer-match-when"
        label={t("any")}
        checked={!match.draft.thisWeek}
        onChoose={() => match.setThisWeek(false)}
      />
    </div>
  );
}

function MatchResults({
  match,
  answers,
}: {
  match: Match;
  answers: PeerMatchAnswers;
}) {
  const t = useTranslations("iaIskur.take.match");
  const tTopic = useTranslations("peerTopics");
  const results = usePeerMatchResults(answers);
  return (
    <div className="space-y-6">
      <BackButton href={STUDENT_PEER_MENTORING_HREF}>{t("back")}</BackButton>
      <header className="flex flex-col gap-4">
        <ScreenHeading screen={peerMatchHref(answers)} takesFocus={match.moved}>
          {t("result.title")}
        </ScreenHeading>
        <AnswersSummary
          answers={answers}
          subTopics={match.answeredSubTopics}
          onEdit={match.edit}
        />
      </header>
      <QueryNotice isLoading={results.isLoading} error={results.error} />
      {/* The count alone: announcing the cards too would read the whole page out. */}
      <p role="status" className="sr-only">
        {results.mentors.length > 0
          ? t("result.found", { total: results.total })
          : null}
      </p>
      <div className="flex flex-col gap-6">
        {results.loaded && results.mentors.length === 0 ? (
          <InlineAlert tone={StatusTone.Info} title={t("result.noneTitle")}>
            {t("result.noneBody")}
          </InlineAlert>
        ) : null}
        {results.mentors.length > 0 ? (
          <section
            aria-labelledby="peer-match-found"
            className="flex flex-col gap-5"
          >
            <div className="flex flex-col gap-1">
              <SectionHeader
                id="peer-match-found"
                title={t("result.found", { total: results.total })}
                hint={
                  results.best
                    ? t("result.best", { shown: results.mentors.length })
                    : undefined
                }
              />
              {results.mentors.length > 1 ? (
                <p className="type-body-sm text-text-muted">
                  {t(`result.order.${answers.thisWeek ? "week" : "any"}`)}
                </p>
              ) : null}
            </div>
            {results.noSubTopic ? (
              <InlineAlert tone={StatusTone.Info}>
                {t("result.noSubTopic")}
              </InlineAlert>
            ) : null}
            {results.noneFree ? (
              <InlineAlert tone={StatusTone.Info}>
                {t("result.noneFree")}
              </InlineAlert>
            ) : null}
            <ol className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {results.mentors.map(({ mentor, reasons, href }) => (
                <li key={mentor.mentorId}>
                  <RecommendedCard
                    mentor={mentor}
                    reasons={reasons}
                    availability={PeerRequestAvailability.Open}
                    href={href}
                  />
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
      {results.loaded ? (
        <div className="flex flex-col gap-5 border-t border-border-subtle pt-6">
          {results.otherTopics.length > 0 ? (
            <section
              aria-labelledby="peer-match-others"
              className="flex flex-col gap-3"
            >
              <h2
                id="peer-match-others"
                className="type-label text-text-primary"
              >
                {t("result.others")}
              </h2>
              <div className="flex flex-wrap gap-2">
                {results.otherTopics.map(({ category, mentorCount }) => (
                  <Button
                    key={category}
                    variant={ButtonVariant.Ghost}
                    size={ButtonSize.Small}
                    onClick={() => match.showTopic(category)}
                  >
                    {t("result.otherCount", {
                      topic: tTopic(category),
                      count: mentorCount,
                    })}
                  </Button>
                ))}
              </div>
            </section>
          ) : null}
          <Button
            href={STUDENT_PEER_MENTORING_HREF}
            variant={ButtonVariant.Secondary}
            className="w-fit"
          >
            {t("result.all")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function AnswersSummary({
  answers,
  subTopics,
  onEdit,
}: {
  answers: PeerMatchAnswers;
  subTopics: Match["answeredSubTopics"];
  onEdit: () => void;
}) {
  const t = useTranslations("iaIskur.take.match");
  const tTopic = useTranslations("peerTopics");
  const tSubTopic = useTranslations("studentProfileCompletion.subtopics");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ul aria-label={t("answers")} className="flex flex-wrap gap-2">
        <li>
          <Chip>{tTopic(answers.topic)}</Chip>
        </li>
        {subTopics.map((sub) => (
          <li key={sub.id}>
            <Chip>{tSubTopic(sub.labelKey)}</Chip>
          </li>
        ))}
        {answers.need ? (
          <li>
            <Chip>{t(`need.options.${answers.need}`)}</Chip>
          </li>
        ) : null}
        <li>
          <Chip>{t(answers.thisWeek ? "when.week" : "when.any")}</Chip>
        </li>
      </ul>
      <Button
        variant={ButtonVariant.Ghost}
        size={ButtonSize.Small}
        onClick={onEdit}
      >
        {t("edit")}
      </Button>
    </div>
  );
}
