import { describe, expect, it } from "vitest";

import { StudyLevel } from "@/interfaces/institution";
import { PeerTopicCategory } from "@/interfaces/peer-mentoring";
import { ProfileCompletionStep } from "@/interfaces/student-profile-completion";
import { PROFILE_COMPLETION_CATEGORIES } from "@/lib/client/fixtures/student-profile-completion";
import { Locale } from "@/lib/i18n";
import {
  completionStepState,
  completionSummary,
  PROFILE_COMPLETION_STEPS,
  stepAfter,
  stepBefore,
  titledName,
  welcomeFacts,
} from "@/lib/profile-completion";
import { CompletionStepState, WelcomeFact } from "@/types/profile-completion";
import { STUDENT_RECORD } from "@test/fixtures/profile-completion";

describe("completionStepState", () => {
  it("marks earlier steps done, the current one current and later ones upcoming", () => {
    expect(
      PROFILE_COMPLETION_STEPS.map((step) =>
        completionStepState(step, ProfileCompletionStep.Topics),
      ),
    ).toEqual([
      CompletionStepState.Done,
      CompletionStepState.Current,
      CompletionStepState.Upcoming,
    ]);
  });
});

describe("stepAfter / stepBefore", () => {
  it("moves one step and stops at either end", () => {
    expect(stepAfter(ProfileCompletionStep.Welcome)).toBe(
      ProfileCompletionStep.Topics,
    );
    expect(stepAfter(ProfileCompletionStep.Goal)).toBe(
      ProfileCompletionStep.Goal,
    );
    expect(stepBefore(ProfileCompletionStep.Goal)).toBe(
      ProfileCompletionStep.Topics,
    );
    expect(stepBefore(ProfileCompletionStep.Welcome)).toBe(
      ProfileCompletionStep.Welcome,
    );
  });
});

describe("completionSummary", () => {
  it("keeps catalogue order and drops sub-topics of unchosen topics", () => {
    const summary = completionSummary(PROFILE_COMPLETION_CATEGORIES, {
      topics: [
        PeerTopicCategory.TechnicalDigital,
        PeerTopicCategory.AcademicDevelopment,
      ],
      subtopics: ["fixture-code", "fixture-cv"],
    });
    expect(summary.topics).toEqual([
      PeerTopicCategory.AcademicDevelopment,
      PeerTopicCategory.TechnicalDigital,
    ]);
    expect(summary.subtopics.map((sub) => sub.id)).toEqual(["fixture-code"]);
  });

  it("is empty when nothing is chosen", () => {
    expect(
      completionSummary(PROFILE_COMPLETION_CATEGORIES, {
        topics: [],
        subtopics: [],
      }),
    ).toEqual({ topics: [], subtopics: [] });
  });
});

describe("titledName", () => {
  it("puts the title before the name, and leaves it out when there is none", () => {
    expect(titledName("Doç. Dr.", "Elif Şahin")).toBe("Doç. Dr. Elif Şahin");
    expect(titledName(null, "Elif Şahin")).toBe("Elif Şahin");
  });
});

describe("welcomeFacts", () => {
  it("lists the record's rows in the design's order with a worded class", () => {
    const facts = welcomeFacts(
      STUDENT_RECORD,
      (year, level) => `${year}-${level}`,
      Locale.Tr,
    );
    expect(facts).toEqual([
      { key: WelcomeFact.FullName, value: "Ayşe Yılmaz" },
      { key: WelcomeFact.Email, value: "ayse.yilmaz@odtu-dev.invalid" },
      { key: WelcomeFact.Department, value: "Endüstri Mühendisliği" },
      { key: WelcomeFact.ClassYear, value: `3-${StudyLevel.Bachelor}` },
      { key: WelcomeFact.Advisor, value: "Doç. Dr. Elif Şahin" },
    ]);
  });

  it("names the department in the reader's language", () => {
    const facts = welcomeFacts(
      { ...STUDENT_RECORD, departmentName: "Endüstri Mühendisliği" },
      () => null,
      Locale.En,
    );
    expect(facts).toContainEqual({
      key: WelcomeFact.Department,
      value: "Industrial Engineering",
    });
  });

  it("leaves missing values as null", () => {
    const facts = welcomeFacts(
      {
        ...STUDENT_RECORD,
        email: null,
        departmentName: null,
        classYear: null,
        programLevel: null,
        advisor: null,
      },
      () => null,
      Locale.Tr,
    );
    expect(facts.slice(1).every((fact) => fact.value === null)).toBe(true);
  });
});
