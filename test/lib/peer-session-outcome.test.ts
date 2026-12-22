import { describe, expect, it } from "vitest";

import {
  AppointmentKind,
  AppointmentSide,
  AppointmentStatus,
} from "@/interfaces/appointment";
import {
  canRatePeerSession,
  isNoShowForMentee,
  isPeerSessionOutcomeUndoable,
  isRatedPeerSession,
  markablePeerSessionOutcome,
  meetingReportOutcome,
  PEER_SESSION_BENEFIT_IDS,
  peerSessionFeedback,
} from "@/lib/peer-session-outcome";
import tr from "@/messages/ia/iskur/tr.json";
import { PeerSessionOutcome } from "@/types/peer-session-outcome";
import { peerAppointment } from "@test/fixtures/student-appointments";

const NOW = new Date("2026-11-12T09:00:00.000Z");
const STARTED = "2026-11-12T08:00:00.000Z";
const AHEAD = "2026-11-12T10:00:00.000Z";
const UNMARKED = {
  heldAt: null,
  noShowAt: null,
  rated: false,
  reportSent: false,
};

describe("markablePeerSessionOutcome", () => {
  const asMentor = { side: AppointmentSide.Mentor, startsAt: STARTED };

  it("gives the mentor what they marked on a session that started", () => {
    expect(
      markablePeerSessionOutcome(
        peerAppointment({ ...asMentor, outcome: UNMARKED }),
        NOW,
      ),
    ).toBe(PeerSessionOutcome.Unmarked);
    expect(
      markablePeerSessionOutcome(
        peerAppointment({
          ...asMentor,
          outcome: { ...UNMARKED, heldAt: NOW.toISOString() },
        }),
        NOW,
      ),
    ).toBe(PeerSessionOutcome.Held);
  });

  it("gives nothing to mark to the mentee, before the start, on a cancelled session, an Office Hours one or an older backend", () => {
    const cases = [
      { ...asMentor, side: AppointmentSide.Mentee, outcome: UNMARKED },
      { ...asMentor, startsAt: AHEAD, outcome: UNMARKED },
      { ...asMentor, status: AppointmentStatus.Cancelled, outcome: UNMARKED },
      { ...asMentor, kind: AppointmentKind.OfficeHours, outcome: UNMARKED },
      { ...asMentor, outcome: undefined },
    ];
    for (const overrides of cases) {
      expect(
        markablePeerSessionOutcome(peerAppointment(overrides), NOW),
      ).toBeNull();
    }
  });
});

describe("canRatePeerSession", () => {
  it("lets the mentee rate a started session they have not rated, held or not", () => {
    expect(
      canRatePeerSession(
        peerAppointment({ startsAt: STARTED, outcome: UNMARKED }),
        NOW,
      ),
    ).toBe(true);
  });

  it("refuses a rated session, a no-show, the mentor, and a session ahead", () => {
    const cases = [
      { startsAt: STARTED, outcome: { ...UNMARKED, rated: true } },
      { startsAt: STARTED, outcome: { ...UNMARKED, noShowAt: STARTED } },
      { startsAt: STARTED, side: AppointmentSide.Mentor, outcome: UNMARKED },
      { startsAt: AHEAD, outcome: UNMARKED },
    ];
    for (const overrides of cases) {
      expect(canRatePeerSession(peerAppointment(overrides), NOW)).toBe(false);
    }
  });
});

describe("isRatedPeerSession", () => {
  it("is the mentee's own rating only", () => {
    const rated = { ...UNMARKED, rated: true };
    expect(isRatedPeerSession(peerAppointment({ outcome: rated }))).toBe(true);
    expect(
      isRatedPeerSession(
        peerAppointment({ side: AppointmentSide.Mentor, outcome: rated }),
      ),
    ).toBe(false);
  });
});

describe("isNoShowForMentee", () => {
  it("is the mentee's own peer session that the mentor marked as a no-show", () => {
    const noShow = { ...UNMARKED, noShowAt: STARTED };
    expect(isNoShowForMentee(peerAppointment({ outcome: noShow }))).toBe(true);
    expect(isNoShowForMentee(peerAppointment({ outcome: UNMARKED }))).toBe(
      false,
    );
    expect(
      isNoShowForMentee(
        peerAppointment({ side: AppointmentSide.Mentor, outcome: noShow }),
      ),
    ).toBe(false);
    expect(
      isNoShowForMentee(
        peerAppointment({ kind: AppointmentKind.OfficeHours, outcome: noShow }),
      ),
    ).toBe(false);
  });
});

describe("meetingReportOutcome", () => {
  it("reads the report's marks, and none from an older backend", () => {
    expect(
      meetingReportOutcome({ heldConfirmedAt: STARTED, noShowAt: null }),
    ).toBe(PeerSessionOutcome.Held);
    expect(meetingReportOutcome({ noShowAt: STARTED })).toBe(
      PeerSessionOutcome.NoShow,
    );
    expect(meetingReportOutcome({})).toBe(PeerSessionOutcome.Unmarked);
  });
});

describe("peerSessionFeedback", () => {
  it("sends one rating and the picked benefits' Turkish text in the form's order", () => {
    expect(
      peerSessionFeedback(5, new Set(["motivation", "clarity"] as const)),
    ).toEqual({
      ratings: [5],
      benefits: ["Ne yapacağım netleşti", "Motivasyonum arttı"],
    });
  });
});

describe("the saved benefit texts", () => {
  // The backend reads these exact texts as benefits (MeetingFeedbackAnswers.MENTEE_QUALITIES); any other text is a note.
  it("are the ones the form shows in Turkish", () => {
    const all = new Set(PEER_SESSION_BENEFIT_IDS);
    expect(peerSessionFeedback(5, all).benefits).toEqual(
      PEER_SESSION_BENEFIT_IDS.map((id) => tr.session.rating.benefits[id]),
    );
  });
});

describe("isPeerSessionOutcomeUndoable", () => {
  it("allows the undo until the report is sent", () => {
    expect(isPeerSessionOutcomeUndoable(UNMARKED)).toBe(true);
    expect(isPeerSessionOutcomeUndoable(null)).toBe(true);
    expect(
      isPeerSessionOutcomeUndoable({ ...UNMARKED, reportSent: true }),
    ).toBe(false);
  });
});
