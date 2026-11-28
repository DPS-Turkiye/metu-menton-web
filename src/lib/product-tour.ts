import type { IskurTeamReveal } from "@/interfaces/iskur-onboarding";
import { Workspace } from "@/interfaces/workspace";
import {
  CardPlacement,
  IskurStage,
  TourAdvance,
  TourAnchor,
  TourNeed,
  TourRole,
  TourStepKey,
  type Box,
  type CardPosition,
  type StudentTourFacts,
  type TourDefinition,
} from "@/types/product-tour";

const STUDENT_HOME = "/student";
const STUDENT_OFFICE_HOURS = "/student/office-hours";
const STUDENT_PEER_MENTORING = "/student/peer-mentoring";
const STUDENT_APPOINTMENTS = "/student/appointments";
const ACADEMICIAN_HOME = "/academician";
const ACADEMICIAN_APPOINTMENTS = "/academician/appointments";

/** The steps of each tour, in the order of the "07 Product Tour" frames. */
export const TOURS: Readonly<Record<TourRole, TourDefinition>> = {
  [TourRole.Student]: {
    role: TourRole.Student,
    workspace: Workspace.OdtuStudent,
    home: STUDENT_HOME,
    exit: STUDENT_HOME,
    steps: [
      {
        key: TourStepKey.OfficeHours,
        anchor: TourAnchor.NavOfficeHours,
        advance: TourAdvance.Click,
        route: STUDENT_HOME,
      },
      {
        key: TourStepKey.PickAcademician,
        anchor: TourAnchor.OfficeHoursAcademician,
        advance: TourAdvance.Click,
        // Below lg the menu sits in a closed drawer, so step 1 ends with "İleri" and this page has to be opened.
        route: STUDENT_OFFICE_HOURS,
      },
      {
        key: TourStepKey.PickSlot,
        anchor: TourAnchor.OfficeHoursContinue,
        advance: TourAdvance.Click,
      },
      {
        key: TourStepKey.SendRequest,
        anchor: TourAnchor.AppointmentRequestSubmit,
        advance: TourAdvance.Arrival,
      },
      {
        key: TourStepKey.RequestSent,
        anchor: TourAnchor.AppointmentRequestSent,
        advance: TourAdvance.Finish,
        route: STUDENT_APPOINTMENTS,
      },
    ],
  },
  [TourRole.PeerMentor]: {
    role: TourRole.PeerMentor,
    workspace: Workspace.OdtuStudent,
    home: STUDENT_HOME,
    exit: STUDENT_HOME,
    steps: [
      {
        key: TourStepKey.PeerMentoring,
        anchor: TourAnchor.NavPeerMentoring,
        advance: TourAdvance.Click,
        route: STUDENT_HOME,
      },
      {
        key: TourStepKey.GiveSide,
        anchor: TourAnchor.PeerMentoringGiveToggle,
        advance: TourAdvance.Click,
        route: STUDENT_PEER_MENTORING,
      },
      {
        key: TourStepKey.AcceptRequest,
        anchor: TourAnchor.PeerRequestAccept,
        advance: TourAdvance.Click,
      },
      {
        key: TourStepKey.AppointmentsList,
        anchor: TourAnchor.AppointmentsFirstRow,
        advance: TourAdvance.Finish,
        route: STUDENT_APPOINTMENTS,
      },
    ],
  },
  // TEST UI: placeholder until the design team's screen; replace when it arrives.
  // (The placement, team and find-a-mentor tours below have no "Product Tour" frame in the revised file yet.)
  [TourRole.IskurNewcomer]: {
    role: TourRole.IskurNewcomer,
    workspace: Workspace.OdtuStudent,
    home: STUDENT_HOME,
    exit: STUDENT_HOME,
    steps: [
      {
        key: TourStepKey.Placement,
        anchor: TourAnchor.IskurPlacement,
        advance: TourAdvance.Next,
        route: STUDENT_HOME,
      },
      {
        key: TourStepKey.PeerMentoringOptional,
        anchor: TourAnchor.NavPeerMentoring,
        advance: TourAdvance.Next,
        needs: TourNeed.PeerMentoring,
      },
      {
        key: TourStepKey.Profile,
        anchor: TourAnchor.NavMyProfile,
        advance: TourAdvance.Finish,
      },
    ],
  },
  [TourRole.IskurIntern]: {
    role: TourRole.IskurIntern,
    workspace: Workspace.OdtuStudent,
    home: STUDENT_HOME,
    exit: STUDENT_HOME,
    steps: [
      {
        key: TourStepKey.Team,
        anchor: TourAnchor.IskurTeam,
        advance: TourAdvance.Next,
        route: STUDENT_HOME,
      },
      {
        key: TourStepKey.Todo,
        anchor: TourAnchor.IskurTodo,
        advance: TourAdvance.Next,
      },
      {
        key: TourStepKey.ThisWeek,
        anchor: TourAnchor.IskurThisWeek,
        advance: TourAdvance.Next,
      },
      {
        key: TourStepKey.WorkLog,
        anchor: TourAnchor.IskurWorkLog,
        advance: TourAdvance.Click,
      },
      {
        // The header is on every student page, the work log's included.
        key: TourStepKey.Messages,
        anchor: TourAnchor.IskurMessages,
        advance: TourAdvance.Finish,
      },
    ],
  },
  [TourRole.PeerMentee]: {
    role: TourRole.PeerMentee,
    workspace: Workspace.OdtuStudent,
    home: STUDENT_HOME,
    exit: STUDENT_HOME,
    steps: [
      {
        key: TourStepKey.FindMentors,
        anchor: TourAnchor.NavPeerMentoring,
        advance: TourAdvance.Click,
        route: STUDENT_HOME,
      },
      {
        key: TourStepKey.Discover,
        anchor: TourAnchor.PeerMentorDirectory,
        advance: TourAdvance.Next,
        route: STUDENT_PEER_MENTORING,
      },
      {
        key: TourStepKey.Appointments,
        anchor: TourAnchor.NavMyAppointments,
        advance: TourAdvance.Finish,
      },
    ],
  },
  [TourRole.Academician]: {
    role: TourRole.Academician,
    workspace: Workspace.OdtuAcademician,
    home: ACADEMICIAN_HOME,
    exit: ACADEMICIAN_APPOINTMENTS,
    steps: [
      {
        key: TourStepKey.AddAvailability,
        anchor: TourAnchor.AvailabilityAdd,
        advance: TourAdvance.Click,
        route: ACADEMICIAN_HOME,
      },
      {
        key: TourStepKey.WeeklyHours,
        anchor: TourAnchor.AvailabilityWeekly,
        advance: TourAdvance.Next,
      },
      {
        key: TourStepKey.OpenRequest,
        anchor: TourAnchor.CalendarPendingRequest,
        advance: TourAdvance.Click,
        route: ACADEMICIAN_APPOINTMENTS,
      },
      {
        key: TourStepKey.AnswerRequest,
        anchor: TourAnchor.RequestDrawerAccept,
        advance: TourAdvance.Click,
      },
    ],
  },
};

/**
 * The tour that may open for this account in its workspace. A student gets the one for where they are now, and only
 * for something they can do today: answering a request waiting for them, their team's daily work, the placement,
 * Office Hours while it is open, or finding a peer mentor. Teknokent workspaces have no tour yet.
 */
export function tourRoleOf(
  workspace: Workspace | null,
  student: StudentTourFacts,
): TourRole | null {
  if (workspace === Workspace.OdtuAcademician) return TourRole.Academician;
  if (workspace !== Workspace.OdtuStudent) return null;
  if (student.hasRequestToAnswer) return TourRole.PeerMentor;
  if (student.iskurStage === IskurStage.Placed) return TourRole.IskurIntern;
  if (student.iskurStage === IskurStage.Newcomer) {
    return TourRole.IskurNewcomer;
  }
  if (student.officeHoursOpen) return TourRole.Student;
  return student.peerMentoringShown ? TourRole.PeerMentee : null;
}

/** Where an İŞKUR intern is, from their team reveal (null when they are not an intern). */
export function iskurStageOf(
  reveal: Pick<IskurTeamReveal, "placement"> | null,
): IskurStage {
  if (reveal === null) return IskurStage.None;
  return reveal.placement === null ? IskurStage.Newcomer : IskurStage.Placed;
}

const LATER_TOURS: Partial<Record<TourRole, readonly TourRole[]>> = {
  [TourRole.IskurNewcomer]: [TourRole.IskurIntern, TourRole.PeerMentor],
  [TourRole.IskurIntern]: [TourRole.PeerMentor],
};

/**
 * The tours an intern gets after this one, as they move on (placed in a team, then a peer mentor with a request).
 * Once one of them is seen, an earlier one does not open by itself any more (a mentor whose requests are answered
 * is not walked back through the placement).
 */
export function laterTours(role: TourRole): readonly TourRole[] {
  return LATER_TOURS[role] ?? [];
}

/** The tour as this student gets it: without the steps whose element their screens do not have. */
export function tourFor(
  role: TourRole,
  student: StudentTourFacts,
): TourDefinition {
  const tour = TOURS[role];
  return {
    ...tour,
    steps: tour.steps.filter(
      (step) =>
        step.needs !== TourNeed.PeerMentoring || student.peerMentoringShown,
    ),
  };
}

/** Whether a tour run belongs on this workspace's pages, so a run in progress there goes on. */
export function isTourOf(role: TourRole, workspace: Workspace) {
  return TOURS[role].workspace === workspace;
}

/** The `data-tour` selector of a step's anchor. */
export function anchorSelector(anchor: TourAnchor) {
  return `[data-tour="${anchor}"]`;
}

/** Whether a page path is exactly a step's page, ignoring a trailing slash. */
export function isOnRoute(pathname: string, route: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === route;
}

const INTERACTIVE_TAGS = new Set([
  "A",
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "SUMMARY",
]);
const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "tab",
  "option",
  "menuitem",
  "checkbox",
  "radio",
  "switch",
]);

/**
 * Whether a keyboard user can reach and press the element. A step on anything else also shows "İleri", so the
 * tour never asks for a click only a mouse can make.
 */
export function isInteractiveElement(element: Element) {
  if (INTERACTIVE_TAGS.has(element.tagName)) return true;
  const role = element.getAttribute("role");
  if (role !== null && INTERACTIVE_ROLES.has(role)) return true;
  const tabIndex = element.getAttribute("tabindex");
  return tabIndex !== null && Number(tabIndex) >= 0;
}

const INTERACTIVE_SELECTOR = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "[tabindex]",
  ...[...INTERACTIVE_ROLES].map((role) => `[role="${role}"]`),
].join(", ");

/**
 * The control a step's "… tıkla" hint focuses: the anchor itself, or the first control inside it. Screens put
 * `data-tour` on a wrapper when their button component does not pass data attributes on.
 */
export function interactiveTarget(element: HTMLElement): HTMLElement | null {
  if (isInteractiveElement(element)) return element;
  return (
    [...element.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR)].find(
      (child) => isInteractiveElement(child) && !child.matches(":disabled"),
    ) ?? null
  );
}

/**
 * Whether the element is on screen at all (not `display: none` itself or through a parent). Browsers without
 * `checkVisibility` (Safari before 17.4) answer from the element's layout boxes instead.
 */
export function isShown(element: Element) {
  const supported: Partial<Pick<Element, "checkVisibility">> = element;
  return typeof supported.checkVisibility === "function"
    ? element.checkVisibility()
    : element.getClientRects().length > 0;
}

export const CARD_WIDTH = 340;
/** The card's height before it is measured: the design's three-line step. */
export const CARD_FALLBACK_HEIGHT = 210;
const GAP = 18;
const MARGIN = 16;
const ARROW_INSET = 24;
const DOCK_BELOW_WIDTH = 640;
/** Targets inside the top bar (the menu) get the card underneath, as in the design. */
const TOP_BAR_BOTTOM = 120;

type Viewport = { width: number; height: number };
type SidePlacement = Exclude<
  CardPlacement,
  CardPlacement.Docked | CardPlacement.Centered
>;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function arrowAlong(center: number, start: number, length: number) {
  return clamp(center - start, ARROW_INSET, length - ARROW_INSET);
}

/**
 * Where the step card goes: beside the highlighted element on the first side with room, clamped to the screen,
 * with the arrow pointing at the element. Phones get the card docked at the bottom; a missing target centres it.
 */
export function placeCard(
  target: Box | null,
  cardHeight: number,
  viewport: Viewport,
): CardPosition {
  // Never negative: the first render can see a zero-sized screen (the server snapshot).
  const width = Math.max(0, Math.min(CARD_WIDTH, viewport.width - MARGIN * 2));
  const docked = {
    top: Math.max(MARGIN, viewport.height - cardHeight - MARGIN),
    left: MARGIN,
    width,
    placement: CardPlacement.Docked,
    arrowOffset: null,
  };
  if (target === null) {
    return {
      top: Math.max(MARGIN, (viewport.height - cardHeight) / 2),
      left: (viewport.width - width) / 2,
      width,
      placement: CardPlacement.Centered,
      arrowOffset: null,
    };
  }
  if (viewport.width < DOCK_BELOW_WIDTH) {
    return { ...docked, width: Math.max(0, viewport.width - MARGIN * 2) };
  }

  const centerX = target.left + target.width / 2;
  // Beside a tall element the arrow points near its top, where its title usually is.
  const anchorY = target.top + Math.min(target.height / 2, 32);
  const horizontalLeft = clamp(
    centerX - width / 2,
    MARGIN,
    viewport.width - width - MARGIN,
  );
  // Beside the element the card must fit the screen's height; otherwise it goes above, below or docked.
  const fitsBeside = cardHeight + MARGIN * 2 <= viewport.height;
  const sideTop = clamp(
    anchorY - ARROW_INSET - 8,
    MARGIN,
    viewport.height - cardHeight - MARGIN,
  );

  const candidates: Record<
    SidePlacement,
    { fits: boolean; position: CardPosition }
  > = {
    [CardPlacement.Below]: {
      fits:
        target.top + target.height + GAP + cardHeight <=
        viewport.height - MARGIN,
      position: {
        top: target.top + target.height + GAP,
        left: horizontalLeft,
        width,
        placement: CardPlacement.Below,
        arrowOffset: arrowAlong(centerX, horizontalLeft, width),
      },
    },
    [CardPlacement.Above]: {
      fits: target.top - GAP - cardHeight >= MARGIN,
      position: {
        top: target.top - GAP - cardHeight,
        left: horizontalLeft,
        width,
        placement: CardPlacement.Above,
        arrowOffset: arrowAlong(centerX, horizontalLeft, width),
      },
    },
    [CardPlacement.Right]: {
      fits:
        fitsBeside &&
        target.left + target.width + GAP + width <= viewport.width - MARGIN,
      position: {
        top: sideTop,
        left: target.left + target.width + GAP,
        width,
        placement: CardPlacement.Right,
        arrowOffset: arrowAlong(anchorY, sideTop, cardHeight),
      },
    },
    [CardPlacement.Left]: {
      fits: fitsBeside && target.left - GAP - width >= MARGIN,
      position: {
        top: sideTop,
        left: target.left - GAP - width,
        width,
        placement: CardPlacement.Left,
        arrowOffset: arrowAlong(anchorY, sideTop, cardHeight),
      },
    },
  };

  const order: SidePlacement[] =
    target.top + target.height <= TOP_BAR_BOTTOM
      ? [
          CardPlacement.Below,
          CardPlacement.Right,
          CardPlacement.Left,
          CardPlacement.Above,
        ]
      : [
          CardPlacement.Right,
          CardPlacement.Left,
          CardPlacement.Below,
          CardPlacement.Above,
        ];
  const fitting = order.find((placement) => candidates[placement].fits);
  // Nothing fits (an element as big as the screen): keep the card on screen at the bottom.
  return fitting === undefined ? docked : candidates[fitting].position;
}

/** The four rectangles around a box that dim the page and catch clicks, leaving the box itself open. */
export function panesAround(
  box: Box,
  viewport: Viewport,
): Record<"top" | "bottom" | "left" | "right", Box> {
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  return {
    top: {
      top: 0,
      left: 0,
      width: viewport.width,
      height: Math.max(0, box.top),
    },
    bottom: {
      top: bottom,
      left: 0,
      width: viewport.width,
      height: Math.max(0, viewport.height - bottom),
    },
    left: {
      top: box.top,
      left: 0,
      width: Math.max(0, box.left),
      height: box.height,
    },
    right: {
      top: box.top,
      left: right,
      width: Math.max(0, viewport.width - right),
      height: box.height,
    },
  };
}

type Illustration = { src: string; width: number; height: number };

const FIRST_APPOINTMENT: Illustration = {
  src: "/ia/tour/first-appointment.webp",
  width: 456,
  height: 304,
};

/** The welcome dialog's picture: students share one, academicians get the smaller "empty chairs" one. */
export const TOUR_ILLUSTRATIONS: Readonly<Record<TourRole, Illustration>> = {
  [TourRole.Student]: FIRST_APPOINTMENT,
  [TourRole.PeerMentor]: FIRST_APPOINTMENT,
  [TourRole.IskurNewcomer]: FIRST_APPOINTMENT,
  [TourRole.IskurIntern]: FIRST_APPOINTMENT,
  [TourRole.PeerMentee]: FIRST_APPOINTMENT,
  [TourRole.Academician]: {
    src: "/ia/tour/office-hours-ready.webp",
    width: 286,
    height: 190,
  },
};

/** A box grown by `by` px on every side (the halo around the highlight). */
export function grow(box: Box, by: number): Box {
  return {
    top: box.top - by,
    left: box.left - by,
    width: box.width + by * 2,
    height: box.height + by * 2,
  };
}
