export enum NotificationCategory {
  General = "GENERAL",
  Message = "MESSAGE",
  MeetingReminder = "MEETING_REMINDER",
  MeetingChange = "MEETING_CHANGE",
  TaskAssigned = "TASK_ASSIGNED",
  TaskDeadline = "TASK_DEADLINE",
  StartupActivity = "STARTUP_ACTIVITY",
  /** A badge awarded or taken back; never muted, so it has no preference switch. */
  Badge = "BADGE",
}

/** One switch per muteable category; GENERAL notifications are always sent. */
export type NotificationPreferences = {
  messages: boolean;
  meetingReminders: boolean;
  meetingChanges: boolean;
  newTasks: boolean;
  taskDeadlines: boolean;
  startupActivity: boolean;
  /** Every e-mail that can be turned off; the unsubscribe link in such a mail turns this off. */
  emails: boolean;
};

export type NotificationPreferenceKey = keyof NotificationPreferences;

export type UnreadNotificationCount = { unread: number };
