// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { IskurQuestion } from "@/components/common/iskur-question";
import { Button } from "@/components/ia/button";
import { InlineAlert } from "@/components/ia/inline-alert";
import { StatusTone } from "@/components/ia/status-badge";
import { useProgramQuestion } from "@/hooks/use-program-question";

/** Above the student pages until a student who came through the ODTÜ login says which program is theirs. */
export function ProgramQuestionCard() {
  const t = useTranslations("iskurQuestion");
  const question = useProgramQuestion();
  if (!question.open) return null;
  return (
    <section
      aria-labelledby="program-question-title"
      className="mb-8 flex flex-col gap-4 rounded-2xl border border-card-featured-border bg-card-featured-bg p-5"
    >
      <h2 id="program-question-title" className="type-h4 text-text-primary">
        {t("title")}
      </h2>
      <IskurQuestion
        answer={question.answer}
        onAnswer={question.choose}
        disabled={question.saving}
      />
      {question.error ? (
        <InlineAlert tone={StatusTone.Error}>{question.error}</InlineAlert>
      ) : null}
      <div>
        <Button
          onClick={question.submit}
          disabled={question.answer === null || question.saving}
        >
          {t(question.saving ? "saving" : "save")}
        </Button>
      </div>
    </section>
  );
}
