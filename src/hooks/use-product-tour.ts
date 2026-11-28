"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";

import { useAppSession } from "@/components/providers/session-provider";
import { useIskurTeamReveal } from "@/hooks/use-iskur-team-reveal";
import { useOfficeHoursOpen } from "@/hooks/use-office-hours-open";
import {
  usePeerMentorProfile,
  useReceivedPeerRequests,
} from "@/hooks/use-peer-mentor-give";
import { useStudentFeatures } from "@/hooks/use-student-features";
import { useAnchorShown, useTourTarget } from "@/hooks/use-tour-target";
import { UserRole } from "@/interfaces/session";
import { Workspace } from "@/interfaces/workspace";
import { hasPermission } from "@/lib/permissions";
import {
  iskurStageOf,
  isOnRoute,
  isTourOf,
  tourFor,
  tourRoleOf,
} from "@/lib/product-tour";
import {
  settleLegacyTour,
  tourSeen,
  writeTourOutcome,
} from "@/lib/product-tour-storage";
import {
  STUDENT_OFFICE_HOURS_HREF,
  STUDENT_PEER_MENTORING_HREF,
} from "@/lib/student-features";
import { useProductTourStore } from "@/stores/product-tour-store";
import {
  IskurStage,
  TourAdvance,
  TourOutcome,
  TourPhase,
  type StudentTourFacts,
} from "@/types/product-tour";

/** An academician's tour asks nothing about students. */
const NO_STUDENT_FACTS: StudentTourFacts = {
  iskurStage: IskurStage.None,
  peerMentoringShown: false,
  officeHoursOpen: false,
  hasRequestToAnswer: false,
};

/**
 * What an ODTÜ student can do today that a tour could show, once it is known; null while it is still loading or
 * could not be read (no tour is better than the wrong one). Nothing is fetched outside the student workspace, and
 * the mentor's requests only for a peer mentor.
 */
function useStudentTourFacts(student: boolean): StudentTourFacts | null {
  const session = useAppSession();
  const officeHours = useOfficeHoursOpen();
  const features = useStudentFeatures(student);
  const team = useIskurTeamReveal(student);
  // The badge puts the mentor role in the session, which is what lets the backend show the requests.
  const mentor = student && hasPermission(session, UserRole.Mentor);
  const profile = usePeerMentorProfile(mentor);
  const published = Boolean(profile.data);
  const received = useReceivedPeerRequests(published);
  const unknown =
    !officeHours.settled ||
    !features.settled ||
    team.isPending ||
    team.failed ||
    (mentor && (profile.isPending || profile.isError)) ||
    (published && (received.query.isPending || received.query.isError));
  if (!student || unknown) return null;
  return {
    iskurStage: iskurStageOf(team.reveal),
    peerMentoringShown: features.shows(STUDENT_PEER_MENTORING_HREF),
    officeHoursOpen:
      officeHours.open && features.shows(STUDENT_OFFICE_HOURS_HREF),
    hasRequestToAnswer: received.waiting.length > 0,
  };
}

/**
 * The tour that may open in this workspace once the account is known (`role` null when there is none), and what the
 * student's screens have, which decides the tour's steps.
 */
export function useTourRole(workspace: Workspace) {
  const session = useAppSession();
  const student = workspace === Workspace.OdtuStudent;
  const studentFacts = useStudentTourFacts(student);
  const known = session !== null && (!student || studentFacts !== null);
  const facts = studentFacts ?? NO_STUDENT_FACTS;
  return {
    userId: session?.userId ?? null,
    known,
    facts,
    role: known ? tourRoleOf(workspace, facts) : null,
  };
}

/**
 * The tour on a workspace's pages: it opens by itself on the home page until the user finishes or skips it, walks
 * through the steps across pages, and remembers the outcome per user and role.
 */
export function useProductTour(workspace: Workspace) {
  const { userId, known, facts, role: opens } = useTourRole(workspace);
  const pathname = usePathname();
  const router = useRouter();
  const storedRun = useProductTourStore((state) => state.run);
  const actions = useProductTourStore((state) => state.actions);

  useEffect(() => {
    if (userId !== null) actions.hydrate(userId);
  }, [actions, userId]);

  // A run started here goes on even when its tour would no longer open (the request it pointed at was just accepted);
  // a run of another workspace's tour stays saved but is not shown here.
  const ours =
    storedRun !== null && isTourOf(storedRun.role, workspace)
      ? storedRun
      : null;
  // A welcome nobody started yet is for where the student was then: once they moved on (placed after a reload), the
  // welcome of their new tour replaces it.
  const staleRole =
    known && ours?.phase === TourPhase.Welcome && ours.role !== opens
      ? ours.role
      : null;
  const run = staleRole === null ? ours : null;
  useEffect(() => {
    if (staleRole !== null) actions.dismiss(staleRole);
  }, [actions, staleRole]);
  const role = run?.role ?? opens;
  // The steps depend on the student's screens, so a run waits for them instead of counting steps it may not have.
  const { peerMentoringShown } = facts;
  const definition = useMemo(
    () =>
      role === null || !known
        ? null
        : tourFor(role, { ...NO_STUDENT_FACTS, peerMentoringShown }),
    [known, peerMentoringShown, role],
  );
  const step =
    run?.phase === TourPhase.Step
      ? (definition?.steps[run.stepIndex] ?? null)
      : null;
  const stepCount = definition?.steps.length ?? 0;

  useEffect(() => {
    if (userId === null || !known) return;
    settleLegacyTour(userId, opens);
    if (
      opens === null ||
      definition === null ||
      storedRun !== null ||
      !isOnRoute(pathname, definition.home) ||
      tourSeen(userId, opens)
    ) {
      return;
    }
    // The store decides with what it holds now: the run hydrated a moment ago in this same commit wins.
    actions.openIfIdle(userId, opens);
  }, [actions, definition, known, opens, pathname, storedRun, userId]);

  // A step saved before the student's screens lost its element (the menu no longer shows it): nothing to point at.
  const stepGone =
    run?.phase === TourPhase.Step &&
    definition !== null &&
    run.stepIndex >= definition.steps.length;
  useEffect(() => {
    if (stepGone) actions.finish();
  }, [actions, stepGone]);

  const stepIndex = run?.stepIndex ?? -1;
  const next = () => actions.next(stepCount, stepIndex);
  const target = useTourTarget(
    step?.anchor ?? null,
    `${role ?? ""}:${stepIndex}`,
    step?.advance === TourAdvance.Click ? next : null,
  );

  // An "Arrival" step (sending a request) moves on only once the next step's element appears (the success
  // banner): a failed send keeps the user on the form instead of carrying them off.
  const arrived = useAnchorShown(
    step?.advance === TourAdvance.Arrival
      ? (definition?.steps[stepIndex + 1]?.anchor ?? null)
      : null,
  );
  useEffect(() => {
    if (arrived) actions.next(stepCount, stepIndex);
  }, [actions, arrived, stepCount, stepIndex]);

  // Reaching "Hazırsın!" counts as finished even if the tab is closed before the dialog is.
  const done = run?.phase === TourPhase.Done;
  useEffect(() => {
    if (done && userId !== null && role !== null) {
      writeTourOutcome(userId, role, TourOutcome.Completed);
    }
  }, [done, role, userId]);

  // The step's own page, when its element did not turn up where the user is (a reload, a page that does not
  // lead there by itself).
  const route = step?.route;
  useEffect(() => {
    if (target.missing && route !== undefined && !isOnRoute(pathname, route)) {
      router.push(route);
    }
  }, [pathname, route, router, target.missing]);

  const waitsForPress =
    step?.advance === TourAdvance.Click ||
    step?.advance === TourAdvance.Arrival;

  function leave(outcome: TourOutcome) {
    if (role === null) return;
    if (userId !== null) writeTourOutcome(userId, role, outcome);
    actions.dismiss(role);
  }

  return {
    role,
    phase: run?.phase ?? null,
    step,
    stepNumber: (run?.stepIndex ?? 0) + 1,
    stepCount,
    target,
    /** "… tıkla": there is a control to press; the hint also moves keyboard focus to it. */
    offersHint: waitsForPress && target.control !== null,
    /** "İleri": the step asks for it, or its element is missing, or nothing in it can be pressed. */
    offersNext:
      step?.advance === TourAdvance.Next ||
      (waitsForPress &&
        (target.missing ||
          (target.element !== null && target.control === null))),
    focusTarget: () => target.control?.focus(),
    start: actions.start,
    next,
    finish: actions.finish,
    skip: () => leave(TourOutcome.Skipped),
    close: () => leave(TourOutcome.Completed),
    exit: () => {
      leave(TourOutcome.Completed);
      if (definition !== null) router.push(definition.exit);
    },
  };
}

/** "Turu tekrar izle" on Profilim: opens this workspace's tour again from its welcome. */
export function useProductTourReplay(workspace: Workspace) {
  const { userId, role } = useTourRole(workspace);
  const actions = useProductTourStore((state) => state.actions);
  return {
    available: role !== null,
    replay: () => {
      if (userId === null || role === null) return;
      actions.hydrate(userId);
      actions.open(role);
    },
  };
}
