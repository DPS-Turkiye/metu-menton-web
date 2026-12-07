import { describe, expect, it, vi } from "vitest";

import { IskurDocumentSlot } from "@/interfaces/iskur-onboarding";
import { Weekday } from "@/interfaces/mentor";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import {
  askIskurDayCount,
  changeIskurSchedule,
  downloadIskurApplicationDocument,
  getIskurApplications,
  getIskurOnboarding,
  getIskurTeamReveal,
  removeIskurOnboardingDocument,
  replaceIskurUnitSkills,
  saveIskurOnboardingDraft,
  submitIskurOnboarding,
  uploadIskurOnboardingDocument,
} from "@/lib/client/iskur-onboarding";
import { UPLOAD_TIMEOUT_MS } from "@/lib/http-client";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/download", () => ({ downloadBackendFile: vi.fn() }));
vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const COORDINATOR = "/api/coordinator/programs/p%2F1/iskur";
const input = {
  weeklyDays: 1,
  schedule: [],
  priorIskurDays: 0,
  unitIds: [],
  skills: [],
  teamRoles: [],
  leadership: {
    wants: false,
    motivation: null,
    experience: null,
    conflict: null,
  },
};
const file = new File(["%PDF"], "cv.pdf", { type: "application/pdf" });

const calls: ClientCall[] = [
  {
    title: "getIskurOnboarding reads the form",
    call: getIskurOnboarding,
    method: "get",
    args: ["/api/iskur/onboarding"],
  },
  {
    title: "saveIskurOnboardingDraft saves the whole form",
    call: () => saveIskurOnboardingDraft(input),
    method: "put",
    args: ["/api/iskur/onboarding", input],
  },
  {
    title: "changeIskurSchedule sends a placed intern's new hours",
    call: () =>
      changeIskurSchedule([
        { day: Weekday.Tuesday, start: "09:00", end: "16:30" },
      ]),
    method: "put",
    args: [
      "/api/iskur/onboarding/schedule",
      { schedule: [{ day: Weekday.Tuesday, start: "09:00", end: "16:30" }] },
    ],
  },
  {
    title: "askIskurDayCount asks the coordinators for another day count",
    call: () => askIskurDayCount(2),
    method: "post",
    args: ["/api/iskur/onboarding/day-count-request", { weeklyDays: 2 }],
    returnsNothing: true,
  },
  {
    title: "submitIskurOnboarding sends it",
    call: () => submitIskurOnboarding(input),
    method: "post",
    args: ["/api/iskur/onboarding/submit", input],
  },
  {
    title: "uploadIskurOnboardingDocument sends the file to its slot",
    call: () => uploadIskurOnboardingDocument(IskurDocumentSlot.Cv, file),
    method: "post",
    args: [
      "/api/iskur/onboarding/documents/CV",
      expect.any(FormData),
      { timeout: UPLOAD_TIMEOUT_MS },
    ],
  },
  {
    title: "removeIskurOnboardingDocument empties a slot",
    call: () => removeIskurOnboardingDocument(IskurDocumentSlot.Transcript),
    method: "delete",
    args: ["/api/iskur/onboarding/documents/TRANSCRIPT"],
  },
  {
    title: "getIskurTeamReveal reads the team",
    call: getIskurTeamReveal,
    method: "get",
    args: ["/api/iskur/me"],
  },
  {
    title: "getIskurApplications lists the program's forms",
    call: () => getIskurApplications("p/1"),
    method: "get",
    args: [`${COORDINATOR}/applications`],
  },
  {
    title: "replaceIskurUnitSkills replaces a unit's skills",
    call: () => replaceIskurUnitSkills("p/1", "u/1", ["Web ve UX"]),
    method: "put",
    args: [`${COORDINATOR}/units/u%2F1/skills`, { names: ["Web ve UX"] }],
  },
];

describe("İŞKUR onboarding client", () => {
  itSendsEachClientCall(calls, backendHttp);

  it("saves an intern's document from under the program", async () => {
    await downloadIskurApplicationDocument(
      "p/1",
      "u/1",
      IskurDocumentSlot.Cv,
      "cv.pdf",
    );
    expect(downloadBackendFile).toHaveBeenCalledWith(
      `${COORDINATOR}/applications/u%2F1/documents/CV`,
      {},
      "cv.pdf",
    );
  });
});
