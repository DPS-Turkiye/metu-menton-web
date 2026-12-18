import { Edition } from "@/interfaces/edition";
import type {
  NotificationPreferenceKey,
  NotificationPreferences,
} from "@/interfaces/notification";
import { UserRole, type AppSession } from "@/interfaces/session";
import { webHref, type MobileTexts } from "@/lib/mobile";

/** A switch's label and hint are `accountDialogs.preferences.{key}`, shared with the web menu. */
export type PreferenceRow = { key: NotificationPreferenceKey };

// The e-mail switch comes first for everyone: the unsubscribe link in a mail turns it off, and this turns it back on.
const MENTEE_ROWS: PreferenceRow[] = [
  { key: "emails" },
  { key: "messages" },
  { key: "meetingReminders" },
  { key: "newTasks" },
  { key: "taskDeadlines" },
];

const MENTOR_ROWS: PreferenceRow[] = [
  { key: "emails" },
  { key: "messages" },
  { key: "meetingReminders" },
  { key: "meetingChanges" },
  { key: "startupActivity" },
];

// The ODTÜ edition has no startups. The switch is only hidden: a save still sends the stored value with the rest.
const ODTU_MENTOR_ROWS: PreferenceRow[] = MENTOR_ROWS.filter(
  (row) => row.key !== "startupActivity",
);

// ODTÜ students also get peer match and cancellation and office-hours step mail, which follow "meeting changes".
const ODTU_MENTEE_ROWS: PreferenceRow[] = [
  { key: "emails" },
  { key: "messages" },
  { key: "meetingReminders" },
  { key: "meetingChanges" },
  { key: "newTasks" },
  { key: "taskDeadlines" },
];

// Coordinators and admins: e-mail and messages. Their other notices are GENERAL, which only the e-mail switch turns off.
const STAFF_ROWS: PreferenceRow[] = [{ key: "emails" }, { key: "messages" }];

export function preferenceRowsFor(
  role?: UserRole | null,
  edition: Edition = Edition.Teknokent,
) {
  if (role === UserRole.Mentor) {
    return edition === Edition.Odtu ? ODTU_MENTOR_ROWS : MENTOR_ROWS;
  }
  if (role === UserRole.Coordinator || role === UserRole.Admin) {
    return STAFF_ROWS;
  }
  return edition === Edition.Odtu ? ODTU_MENTEE_ROWS : MENTEE_ROWS;
}

export function toggledPreferences(
  preferences: NotificationPreferences,
  key: NotificationPreferenceKey,
): NotificationPreferences {
  return { ...preferences, [key]: !preferences[key] };
}

/** "Atlas AI · Takım yetkilisi" for a mentee, "Mentor · UX/UI" for a mentor. */
export function accountChip(session: AppSession, t: MobileTexts["t"]) {
  if (session.role !== UserRole.Mentor) {
    return [session.organizationName, session.jobTitle]
      .filter(Boolean)
      .join(" · ");
  }
  // A mentor whose title is just "Mentor" would read "Mentor · Mentor".
  const title = session.jobTitle.trim();
  const mentor = t("meeting.mentor");
  return title && title.toLocaleLowerCase("tr-TR") !== "mentor"
    ? `${mentor} · ${title}`
    : mentor;
}

export function accountAvatarClass(role?: UserRole | null) {
  return role === UserRole.Mentor
    ? "bg-[#eaf6ff] text-[#1583d6]"
    : "bg-[#fff1ec] text-[#e0522a]";
}

export function webEditLinkFor(
  role: UserRole | null | undefined,
  t: MobileTexts["t"],
) {
  return role === UserRole.Mentor
    ? {
        title: t("account.webEditMentor"),
        hint: t("account.webEditMentorHint"),
        href: webHref("/mentor-profile"),
      }
    : {
        title: t("account.webEditMentee"),
        hint: t("account.webEditMenteeHint"),
        href: webHref("/profile"),
      };
}
