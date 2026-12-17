import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_REALTIME_URL,
  getAssistantShareApiUrl,
  getAssistantShareReportUploadApiUrl,
  getAssistantShareTranscriptUploadApiUrl,
  getMeetingBotApiUrl,
  getMeetingDocumentDestination,
  getMeetingNoteApiUrl,
  getMeetingNoteDocumentApiUrl,
  getMeetingPresenceDestination,
  getMeetingReportApiUrl,
  getMeetingRoomTopic,
  getMeetingTodoApiUrl,
  getMeetingTodosApiUrl,
  getPublicBackendUrl,
  getRealtimeUrl,
  getTranscriptApiUrl,
} from "@/lib/const";

describe("realtime URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the configured realtime server", () => {
    vi.stubEnv("NEXT_PUBLIC_REALTIME_URL", "wss://rt.menton.test/ws");

    expect(getRealtimeUrl()).toBe("wss://rt.menton.test/ws");
  });

  it("falls back to the local realtime server when none is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_REALTIME_URL", undefined);

    expect(getRealtimeUrl()).toBe(DEFAULT_REALTIME_URL);
  });
});

// The test page runs on jsdom's http://localhost:9.
describe("a second site name", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("calls the API paired with the page's own origin, and its socket", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_EXTRA_SITES",
      "https://other.example=https://api.other.example,http://localhost:9=https://api.second.example",
    );
    vi.stubEnv("NEXT_PUBLIC_REALTIME_URL", "wss://api.main.example/ws");

    expect(getPublicBackendUrl()).toBe("https://api.second.example");
    expect(getRealtimeUrl()).toBe("wss://api.second.example/ws");
  });

  it("keeps the main API on a page opened on any other name", () => {
    const mainBackend = getPublicBackendUrl();
    vi.stubEnv(
      "NEXT_PUBLIC_EXTRA_SITES",
      "https://other.example=https://api.other.example",
    );
    vi.stubEnv("NEXT_PUBLIC_REALTIME_URL", "wss://api.main.example/ws");

    expect(getPublicBackendUrl()).toBe(mainBackend);
    expect(getRealtimeUrl()).toBe("wss://api.main.example/ws");
  });
});

describe("meeting API URLs", () => {
  it("encodes the meeting id in every note and share route", () => {
    expect(getMeetingNoteApiUrl("m/1")).toBe("/api/meetings/m%2F1/note");
    expect(getMeetingNoteDocumentApiUrl("m/1")).toBe(
      "/api/meetings/m%2F1/note/document",
    );
    expect(getMeetingTodosApiUrl("m/1")).toBe("/api/meetings/m%2F1/todos");
    expect(getAssistantShareApiUrl("m/1")).toBe(
      "/api/meetings/m%2F1/assistant-share",
    );
    expect(getAssistantShareTranscriptUploadApiUrl("m/1")).toBe(
      "/api/meetings/m%2F1/assistant-share/transcript-upload",
    );
    expect(getAssistantShareReportUploadApiUrl("m/1")).toBe(
      "/api/meetings/m%2F1/assistant-share/report-upload",
    );
  });

  it("encodes both the meeting and the todo id of a single todo", () => {
    expect(getMeetingTodoApiUrl("m/1", "t 2")).toBe(
      "/api/meetings/m%2F1/todos/t%202",
    );
  });

  it("puts the platform and the provider's meeting id in the backend assistant's path", () => {
    expect(getMeetingBotApiUrl("google_meet", "abc def")).toBe(
      "/api/assistant/bots/google_meet/abc%20def",
    );
    expect(getTranscriptApiUrl("zoom", "1&2")).toBe(
      "/api/assistant/transcripts/zoom/1%262",
    );
    expect(getMeetingReportApiUrl("teams", "x")).toBe(
      "/api/assistant/bots/teams/x/report",
    );
  });
});

describe("meeting socket destinations", () => {
  it("names the meeting's room topic and its document and presence destinations", () => {
    expect(getMeetingRoomTopic("m-1")).toBe("/topic/meetings/m-1");
    expect(getMeetingDocumentDestination("m-1")).toBe(
      "/app/meetings/m-1/document",
    );
    expect(getMeetingPresenceDestination("m-1")).toBe(
      "/app/meetings/m-1/presence",
    );
  });
});
