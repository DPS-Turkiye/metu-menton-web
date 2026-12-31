"use client";

import { useState } from "react";

import {
  useProgramMeetingRatings,
  useProgramReport,
} from "@/hooks/use-program-report";
import type { AdminOverview } from "@/interfaces/admin-overview";
import { ProgramFeature } from "@/interfaces/program";
import {
  pairsIn,
  programsOfType,
  ratingsFromDay,
  reportProgram,
  weekStarts,
} from "@/lib/admin-reporting";
import { hasFeature } from "@/lib/program-features";
import { ALL_PROGRAM_TYPES, type ProgramTypeFilter } from "@/lib/program-types";
import { ReportRange, ReportTab } from "@/types/admin-reporting";

/**
 * Raporlama's choices (type, program, range, tab, selected pair) and what they put on screen. The admin's overview
 * has no peer matches, so a program with peer mentoring shows the numbers of its own report, as its coordinator sees
 * them; `fixedProgram` says that `data` already is that report.
 */
export function useAdminReporting(data: AdminOverview, fixedProgram = false) {
  const [type, setType] = useState<ProgramTypeFilter>(ALL_PROGRAM_TYPES);
  const [programId, setProgramId] = useState<string | null>(null);
  const [range, setRange] = useState(ReportRange.EightWeeks);
  const [tab, setTab] = useState(ReportTab.Program);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const programs = programsOfType(data.programs, type);
  const program = reportProgram(programs, programId);
  const weeks = weekStarts(range, program?.createdAt);
  const usesReport =
    !fixedProgram &&
    program != null &&
    hasFeature(program, ProgramFeature.PeerMentoring);
  const reportQuery = useProgramReport(usesReport ? program.id : null);
  const report = reportQuery.data && {
    ...reportQuery.data,
    // The report carries no user list; Sistem Aktivitesi counts the new accounts.
    users: data.users,
  };
  /** Undefined until a program's own report has loaded. */
  const numbers = usesReport ? report : data;
  const pairs = program && numbers ? pairsIn(numbers, program) : [];
  const selected = pairs.find((pair) => pair.id === selectedId) ?? null;
  const ratingsFrom = ratingsFromDay(range, weeks);
  const ratingsQuery = useProgramMeetingRatings(
    program?.id ?? null,
    ratingsFrom,
  );

  return {
    type,
    /** A new type starts over with its default program and no pair selected. */
    chooseType: (value: ProgramTypeFilter) => {
      setType(value);
      setProgramId(null);
      setSelectedId(null);
    },
    programs,
    program,
    chooseProgram: (id: string) => {
      setProgramId(id);
      setSelectedId(null);
    },
    range,
    setRange,
    tab,
    setTab,
    weeks,
    numbers,
    reportQuery,
    pairs,
    selected,
    selectPair: setSelectedId,
    ratingsFrom,
    ratingsQuery,
  };
}
