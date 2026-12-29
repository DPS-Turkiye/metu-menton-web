import type { InstitutionRecord, StudyLevel } from "@/interfaces/institution";
import {
  ProfileCompletionStep,
  type ProfileCompletionCategory,
  type StudentProfileCompletion,
} from "@/interfaces/student-profile-completion";
import type { Locale } from "@/lib/i18n";
import { odtuUnitName } from "@/lib/odtu-departments";
import { CompletionStepState, WelcomeFact } from "@/types/profile-completion";

export const PROFILE_COMPLETION_STEPS = [
  ProfileCompletionStep.Welcome,
  ProfileCompletionStep.Topics,
  ProfileCompletionStep.Goal,
] as const;

/** The step after `step`, or `step` itself on the last one. */
export function stepAfter(step: ProfileCompletionStep): ProfileCompletionStep {
  return (
    PROFILE_COMPLETION_STEPS[PROFILE_COMPLETION_STEPS.indexOf(step) + 1] ?? step
  );
}

/** The step before `step`, or `step` itself on the first one. */
export function stepBefore(step: ProfileCompletionStep): ProfileCompletionStep {
  return (
    PROFILE_COMPLETION_STEPS[PROFILE_COMPLETION_STEPS.indexOf(step) - 1] ?? step
  );
}

export function completionStepState(
  step: ProfileCompletionStep,
  current: ProfileCompletionStep,
): CompletionStepState {
  if (step < current) return CompletionStepState.Done;
  return step === current
    ? CompletionStepState.Current
    : CompletionStepState.Upcoming;
}

/** The chosen topics and sub-topics in catalogue order, for the summary on the last step. */
export function completionSummary(
  categories: readonly ProfileCompletionCategory[],
  draft: Pick<StudentProfileCompletion, "topics" | "subtopics">,
) {
  const chosen = categories.filter((item) => draft.topics.includes(item.id));
  return {
    topics: chosen.map((item) => item.id),
    subtopics: chosen
      .flatMap((item) => item.subtopics)
      .filter((sub) => draft.subtopics.includes(sub.id)),
  };
}

/** "Doç. Dr. Elif Şahin": the title, when there is one, before the name. */
export function titledName(title: string | null, fullName: string) {
  return [title, fullName].filter(Boolean).join(" ");
}

/**
 * The read-only rows of "ODTÜ'den gelen bilgiler"; `null` where the record has nothing. `classLabel` words the
 * class year and study level ("3. sınıf · Lisans") in the reader's language.
 */
export function welcomeFacts(
  record: InstitutionRecord,
  classLabel: (year: number | null, level: StudyLevel | null) => string | null,
  locale: Locale,
): { key: WelcomeFact; value: string | null }[] {
  return [
    { key: WelcomeFact.FullName, value: record.fullName },
    { key: WelcomeFact.Email, value: record.email },
    {
      key: WelcomeFact.Department,
      value: odtuUnitName(record.departmentName, locale),
    },
    {
      key: WelcomeFact.ClassYear,
      value: classLabel(record.classYear, record.programLevel),
    },
    {
      key: WelcomeFact.Advisor,
      value: record.advisor
        ? titledName(record.advisor.academicTitle, record.advisor.fullName)
        : null,
    },
  ];
}
