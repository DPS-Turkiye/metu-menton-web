import { describe, expect, it } from "vitest";

import { Edition } from "@/interfaces/edition";
import { UserRole, type AppSession } from "@/interfaces/session";
import {
  accountChip,
  preferenceRowsFor,
  toggledPreferences,
  webEditLinkFor,
} from "@/lib/mobile-account";
import { mobileTexts } from "@test/mobile-texts";

const { t } = mobileTexts();

function session(overrides: Partial<AppSession>): AppSession {
  return {
    userId: "u1",
    email: "gamze@atlasai.co",
    fullName: "Gamze Kozak",
    jobTitle: "Takım yetkilisi",
    role: UserRole.Mentee,
    organizationName: "Atlas AI",
    ...overrides,
  };
}

describe("preferenceRowsFor", () => {
  it("shows task switches to mentees and startup switches to mentors", () => {
    expect(preferenceRowsFor(UserRole.Mentee).map((row) => row.key)).toEqual([
      "emails",
      "messages",
      "meetingReminders",
      "newTasks",
      "taskDeadlines",
    ]);
    expect(preferenceRowsFor(UserRole.Mentor).map((row) => row.key)).toEqual([
      "emails",
      "messages",
      "meetingReminders",
      "meetingChanges",
      "startupActivity",
    ]);
  });

  it("leaves the startup switch out for an ODTÜ mentor", () => {
    expect(
      preferenceRowsFor(UserRole.Mentor, Edition.Odtu).map((row) => row.key),
    ).toEqual(["emails", "messages", "meetingReminders", "meetingChanges"]);
    expect(
      preferenceRowsFor(UserRole.Mentor, Edition.Teknokent).map(
        (row) => row.key,
      ),
    ).toContain("startupActivity");
  });

  it("gives an ODTÜ student the meeting-changes switch their peer and office-hours mail follows", () => {
    expect(
      preferenceRowsFor(UserRole.Mentee, Edition.Odtu).map((row) => row.key),
    ).toEqual([
      "emails",
      "messages",
      "meetingReminders",
      "meetingChanges",
      "newTasks",
      "taskDeadlines",
    ]);
  });

  it("gives ODTÜ staff the same switches as Teknokent", () => {
    for (const role of [UserRole.Coordinator, UserRole.Admin]) {
      expect(preferenceRowsFor(role, Edition.Odtu)).toEqual(
        preferenceRowsFor(role, Edition.Teknokent),
      );
    }
  });

  it("gives coordinators and admins only the e-mail and message switches", () => {
    for (const role of [UserRole.Coordinator, UserRole.Admin]) {
      expect(preferenceRowsFor(role).map((row) => row.key)).toEqual([
        "emails",
        "messages",
      ]);
    }
  });
});

describe("toggledPreferences", () => {
  it("flips one switch and keeps the rest", () => {
    const preferences = {
      messages: true,
      meetingReminders: true,
      meetingChanges: true,
      newTasks: true,
      taskDeadlines: false,
      startupActivity: true,
      emails: true,
    };

    expect(toggledPreferences(preferences, "taskDeadlines")).toEqual({
      ...preferences,
      taskDeadlines: true,
    });
  });
});

describe("accountChip and webEditLinkFor", () => {
  it("describes a mentee by startup and title, a mentor as Mentor", () => {
    expect(accountChip(session({}), t)).toBe("Atlas AI · Takım yetkilisi");
    expect(
      accountChip(session({ role: UserRole.Mentor, jobTitle: "UX/UI" }), t),
    ).toBe("Mentor · UX/UI");
    expect(
      accountChip(session({ role: UserRole.Mentor, jobTitle: "Mentor" }), t),
    ).toBe("Mentor");
  });

  it("sends each role to its own profile on the web", () => {
    expect(webEditLinkFor(UserRole.Mentee, t).href).toBe("/profile?web=1");
    expect(webEditLinkFor(UserRole.Mentor, t).href).toBe(
      "/mentor-profile?web=1",
    );
  });

  it("names the web links in English", () => {
    const en = mobileTexts("en").t;
    expect(webEditLinkFor(UserRole.Mentee, en).title).toBe(
      "Edit profile details",
    );
    expect(webEditLinkFor(UserRole.Mentor, en).title).toBe(
      "Availability and expertise",
    );
  });
});
