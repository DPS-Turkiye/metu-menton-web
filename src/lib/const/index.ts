import type { MeetingItem } from "@/interfaces/meeting";
import {
  MentorRequestFilter,
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { parseEmailDomains } from "@/lib/email";
import { parseExtraSites, realtimeUrlOn } from "@/lib/extra-sites";
import { MeetingStatus, type MeetingStatusMeta } from "@/types/assistant";
import { MentorshipWorkspaceTab } from "@/types/mentorship";

/** The name the installed app goes by under its icon: the web manifest and the iOS home screen. */
export const INSTALLED_APP_NAME = "hocam";

export const DEFAULT_APP_URL = "http://localhost:3000";
export const DEFAULT_BACKEND_URL = "http://localhost:8080";
export const BACKEND_HEALTH_PATH = "/api/health";
export const HEALTH_API_PATH = "/api/health";

export * from "./programs";
export * from "./mentorships";
export * from "./mentee-home";

function normalizeUrl(url: string): string {
  return url.replace(/\/$/, "");
}

export const APP_URL = normalizeUrl(process.env.APP_URL ?? DEFAULT_APP_URL);
export const BACKEND_URL = normalizeUrl(
  process.env.BACKEND_URL ?? DEFAULT_BACKEND_URL,
);

export function getBackendUrl(): string {
  return BACKEND_URL;
}

/**
 * The Amplify-hosted frontend's own edge blocks any request body over ~8KB on
 * its proxy routes, so document uploads go straight from the browser to the
 * backend instead. That needs a NEXT_PUBLIC_ variable, since BACKEND_URL is
 * never inlined into the client bundle — amplify.yml derives this one from
 * BACKEND_URL at build time so the two cannot drift apart.
 */
export const PUBLIC_BACKEND_URL = normalizeUrl(
  process.env.NEXT_PUBLIC_BACKEND_URL?.trim() || DEFAULT_BACKEND_URL,
);

/** The API of the second site name this page was opened on, if it was; on the server, and on the main name, null. */
function extraSiteBackendUrl(): string | null {
  if (typeof window === "undefined") return null;
  return (
    parseExtraSites(process.env.NEXT_PUBLIC_EXTRA_SITES).get(
      window.location.origin,
    ) ?? null
  );
}

export function getPublicBackendUrl(): string {
  return extraSiteBackendUrl() ?? PUBLIC_BACKEND_URL;
}

export function getBackendHealthUrl(): string {
  return `${BACKEND_URL}${BACKEND_HEALTH_PATH}`;
}

/** Sign-up e-mail domains for this deployment (metu.edu.tr for ODTÜ); empty lets any address sign up. */
export const ALLOWED_EMAIL_DOMAINS = parseEmailDomains(
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS,
);

export const EMAIL_VERIFICATION_EXEMPT = [
  "admin@teknokent.demo",
  "coordinator@teknokent.demo",
] as const;

export const ACCOUNT_NOT_APPROVED = "ACCOUNT_NOT_APPROVED";
/** A program-coordinator assignment that already exists; the admin flow treats it as done. */
export const ALREADY_COORDINATOR = "ALREADY_COORDINATOR";
export const REGISTRATION_REQUIRED = "REGISTRATION_REQUIRED";
/** Sign-up without the İŞKUR answer while a program outside İŞKUR runs. */
export const ISKUR_ANSWER_REQUIRED = "ISKUR_ANSWER_REQUIRED";
/** Sign-up met a login or an address that already has an account; the person signs in instead. */
export const ACCOUNT_ALREADY_REGISTERED = "ACCOUNT_ALREADY_REGISTERED";
export const EMAIL_ALREADY_REGISTERED = "EMAIL_ALREADY_REGISTERED";
/** A save of the office hours met a meeting or request the academician had not been shown (FR-OH-29). */
export const OFFICE_HOURS_AFFECTED_BOOKINGS_CHANGED =
  "OFFICE_HOURS_AFFECTED_BOOKINGS_CHANGED";
/** No usable session: signed out, or signed in to an account that has no workspace yet. */
export const SESSION_REQUIRED = "SESSION_REQUIRED";
export const FORBIDDEN = "FORBIDDEN";

export const TRANSCRIPT_BOT_LEAD_MS = 60_000;
export const TRANSCRIPT_BOT_MAX_TIMER_MS = 86_400_000;
export const TRANSCRIPT_POLL_MS = 5_000;
export const CALENDAR_MEETING_DURATION_MINUTES = 60;
export const MENTORSHIP_MEETING_DURATION_MINUTES = 45;

/** The backend's meeting assistant: it checks the signed-in caller against the meeting. */
export const BOT_API_PATH = "/api/assistant/bots";
export const TRANSCRIPT_API_PATH = "/api/assistant/transcripts";

export function getBotApiUrl(): string {
  return BOT_API_PATH;
}

function meetingSegment(platform: string, nativeMeetingId: string) {
  return `${encodeURIComponent(platform)}/${encodeURIComponent(nativeMeetingId)}`;
}

/** The meeting's bot: GET reads its state, DELETE stops it. */
export function getMeetingBotApiUrl(
  platform: string,
  nativeMeetingId: string,
): string {
  return `${BOT_API_PATH}/${meetingSegment(platform, nativeMeetingId)}`;
}

export function getTranscriptApiUrl(
  platform: string,
  nativeMeetingId: string,
): string {
  return `${TRANSCRIPT_API_PATH}/${meetingSegment(platform, nativeMeetingId)}`;
}

export function getMeetingReportApiUrl(
  platform: string,
  nativeMeetingId: string,
): string {
  return `${getMeetingBotApiUrl(platform, nativeMeetingId)}/report`;
}

export const DEFAULT_REALTIME_URL = "ws://localhost:8080/ws";
export const REALTIME_TOKEN_API_PATH = "/api/realtime/token";

export function getRealtimeUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_REALTIME_URL ?? DEFAULT_REALTIME_URL;
  const extraSiteBackend = extraSiteBackendUrl();
  return extraSiteBackend
    ? realtimeUrlOn(configured, extraSiteBackend)
    : configured;
}

export function getIskurChannelTopic(channelId: string): string {
  return `/topic/iskur/channels/${channelId}`;
}

export function getMeetingNoteApiUrl(meetingId: string): string {
  return `/api/meetings/${encodeURIComponent(meetingId)}/note`;
}

export function getMeetingNoteDocumentApiUrl(meetingId: string): string {
  return `${getMeetingNoteApiUrl(meetingId)}/document`;
}

export function getMeetingTodosApiUrl(meetingId: string): string {
  return `/api/meetings/${encodeURIComponent(meetingId)}/todos`;
}

export function getMeetingTodoApiUrl(
  meetingId: string,
  todoId: string,
): string {
  return `${getMeetingTodosApiUrl(meetingId)}/${encodeURIComponent(todoId)}`;
}

export function getAssistantShareApiUrl(meetingId: string): string {
  return `/api/meetings/${encodeURIComponent(meetingId)}/assistant-share`;
}

export function getAssistantShareTranscriptUploadApiUrl(
  meetingId: string,
): string {
  return `${getAssistantShareApiUrl(meetingId)}/transcript-upload`;
}

export function getAssistantShareReportUploadApiUrl(meetingId: string): string {
  return `${getAssistantShareApiUrl(meetingId)}/report-upload`;
}

export function getMeetingRoomTopic(meetingId: string): string {
  return `/topic/meetings/${meetingId}`;
}

export function getMeetingDocumentDestination(meetingId: string): string {
  return `/app/meetings/${meetingId}/document`;
}

export function getMeetingPresenceDestination(meetingId: string): string {
  return `/app/meetings/${meetingId}/presence`;
}

export const MENTORSHIPS_TABS = [
  MentorshipWorkspaceTab.MentorPool,
  MentorshipWorkspaceTab.Active,
  MentorshipWorkspaceTab.Requests,
  MentorshipWorkspaceTab.Regular,
  MentorshipWorkspaceTab.History,
] as const;

export const MENTOR_MENTORSHIPS_TABS = [
  MentorshipWorkspaceTab.Requests,
  MentorshipWorkspaceTab.Active,
  MentorshipWorkspaceTab.Regular,
  MentorshipWorkspaceTab.History,
] as const;

export const MENTORSHIP_LIST_PAGE_SIZE = 7;

export const CALENDAR_SUPPORT_AREA = "Takvim toplantısı";

export const MENTOR_DASHBOARD_FILTER_STATUSES: Record<
  Exclude<MentorRequestFilter, MentorRequestFilter.All>,
  MentorshipRequestStatus
> = {
  [MentorRequestFilter.Accepted]: MentorshipRequestStatus.Accepted,
  [MentorRequestFilter.Declined]: MentorshipRequestStatus.Declined,
  [MentorRequestFilter.MoreInfoRequested]:
    MentorshipRequestStatus.MoreInfoRequested,
  [MentorRequestFilter.Pending]: MentorshipRequestStatus.Pending,
};

export const MENTOR_DASHBOARD_FILTER_OPTIONS = [
  [MentorRequestFilter.All, "Tüm Talepler"],
  [MentorRequestFilter.Pending, "Bekleyenler"],
  [MentorRequestFilter.MoreInfoRequested, "Ek Bilgi İstenenler"],
  [MentorRequestFilter.Accepted, "Kabul Edilenler"],
  [MentorRequestFilter.Declined, "Uygun Değil"],
] as const;

export const DASHBOARD_FALLBACK_MEETINGS: MeetingItem[] = [];

export const DASHBOARD_FALLBACK_REQUESTS: MentorshipRequest[] = [];

/** The rating questions in order; their copy is `meetingPages.feedback.questions.<id>`. */
export const MEETING_FEEDBACK_QUESTIONS = [
  { id: "nextSteps" },
  { id: "fit" },
  { id: "expression" },
  { id: "confidence" },
] as const;

export const MEETING_FEEDBACK_BENEFITS = [
  "Önceliklerimi netleştirmek",
  "Finansal modeli anlamak",
  "Varsayımlarımı sorgulamak",
  "Somut aksiyonlar belirlemek",
  "Yeni bir bakış açısı kazanmak",
  "Kaynak / bağlantı önerileri",
] as const;

/** The `meetingPages.feedback.benefits` key of each benefit above, in the same order; the Turkish text is what gets saved. */
export const MEETING_FEEDBACK_BENEFIT_IDS = [
  "priorities",
  "finance",
  "assumptions",
  "actions",
  "perspective",
  "resources",
] as const;

export const ACCEPTED_CALENDAR_DAYS = [
  ["Pzt 12", "09:00", "10:30", "14:00", "15:30"],
  ["Sal 13", "10:00", "11:30"],
  ["Çar 14", "09:00", "14:00", "16:00"],
  ["Per 15", "11:00", "15:00"],
  ["Cum 16", "10:00"],
] as const;

export const MEETING_STATUS_META: Record<MeetingStatus, MeetingStatusMeta> = {
  [MeetingStatus.Scheduled]: {
    color: "var(--ma-blue)",
    bg: "var(--ma-bluebg)",
  },
  [MeetingStatus.Joining]: {
    color: "var(--ma-accent)",
    bg: "var(--ma-accentbg)",
  },
  [MeetingStatus.Active]: {
    color: "var(--ma-green)",
    bg: "var(--ma-greenbg)",
  },
  [MeetingStatus.Completed]: {
    color: "var(--ma-green)",
    bg: "var(--ma-greenbg)",
  },
  [MeetingStatus.Failed]: {
    color: "var(--ma-danger)",
    bg: "var(--ma-dangerbg)",
  },
};

export const DOCUMENT_UPLOAD_ACCEPT = ".pdf,.docx,.xlsx,.pptx";
/** Mirrors the backend's DocumentKind limit for documents (images stay at 5 MB). */
export const DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;

/**
 * The version of the CV-reading consent text (`cvConsent.label`) the person was
 * shown. The backend stores it with each consent, so change it whenever that
 * text changes.
 */
export const CV_CONSENT_TEXT_VERSION = "cv-parsing-2026-11-13";

/** The same, for the startup import's own consent text (`profileTools` `consent`). */
export const STARTUP_IMPORT_CONSENT_TEXT_VERSION = "startup-import-2026-11-13";

export const SUPPORT_EMAIL = "info@menton.com.tr";

/**
 * The ODTÜ dev persona login (/login/odtu/dev). Local development only, together with the backend's
 * INSTITUTION_LOGIN_DEV_STUB; the real ODTÜ login replaces it once ODTÜ's protocol is known.
 */
export function isOdtuDevLoginEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ODTU_DEV_LOGIN === "true";
}
