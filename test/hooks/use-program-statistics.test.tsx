import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useProgramStatistics } from "@/hooks/use-program-statistics";
import { SessionsExportFormat } from "@/interfaces/program-report";
import {
  ParticipantActivityFilter,
  ProgramParticipantRole,
} from "@/interfaces/program-statistics";
import {
  downloadProgramStatistics,
  getProgramStatistics,
} from "@/lib/client/program-report";
import { ParticipantRoleFilter } from "@/lib/program-statistics";
import { useToastStore } from "@/stores/toast-store";
import { programStatisticsFixture } from "@test/fixtures/program-statistics";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-report", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/program-report")>()),
  getProgramStatistics: vi.fn(),
  downloadProgramStatistics: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("useProgramStatistics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useToastStore.setState({ toasts: [] });
    vi.mocked(getProgramStatistics).mockResolvedValue(
      programStatisticsFixture(),
    );
  });

  it("loads participants and filters by search query and role", async () => {
    const { result } = renderHook(() => useProgramStatistics("program-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(getProgramStatistics).toHaveBeenCalledWith("program-1");
    expect(result.current.participants).toHaveLength(3);

    act(() => result.current.setRole(ParticipantRoleFilter.PeerMentors));
    expect(result.current.participants.map((row) => row.userId)).toEqual([
      "mentor-1",
    ]);

    act(() => {
      result.current.setRole(ParticipantRoleFilter.All);
      result.current.setSearch("Fizik");
    });
    expect(result.current.participants.map((row) => row.userId)).toEqual([
      "student-1",
    ]);
  });

  it("filters by mentoring activity on top of the role and counts everyone enrolled", async () => {
    const { result } = renderHook(() => useProgramStatistics("program-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.activity).toBe(ParticipantActivityFilter.All);
    expect(result.current.isActivityFiltered).toBe(false);
    expect(result.current.totalCount).toBe(3);

    act(() => result.current.setActivity(ParticipantActivityFilter.NotTaking));
    expect(result.current.isActivityFiltered).toBe(true);
    expect(result.current.participants.map((row) => row.userId)).toEqual([
      "mentor-1",
      "student-2",
    ]);

    act(() => result.current.setRole(ParticipantRoleFilter.Students));
    expect(result.current.participants.map((row) => row.userId)).toEqual([
      "student-2",
    ]);

    act(() => result.current.setActivity(ParticipantActivityFilter.NotGiving));
    expect(result.current.participants).toEqual([]);
    expect(result.current.totalCount).toBe(3);
  });

  it("exports only the people the role and activity pills select", async () => {
    vi.mocked(downloadProgramStatistics).mockResolvedValue(undefined);
    const { result } = renderHook(() => useProgramStatistics("program-1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.canExport).toBe(true));

    act(() => {
      result.current.setRole(ParticipantRoleFilter.PeerMentors);
      result.current.setActivity(ParticipantActivityFilter.Neither);
    });
    act(() => result.current.exportFile(SessionsExportFormat.Csv));

    await waitFor(() =>
      expect(downloadProgramStatistics).toHaveBeenCalledWith(
        "program-1",
        SessionsExportFormat.Csv,
        {
          role: ProgramParticipantRole.PeerMentor,
          activity: ParticipantActivityFilter.Neither,
        },
      ),
    );
  });

  it("leaves the search out of the export and says it is searching", async () => {
    vi.mocked(downloadProgramStatistics).mockResolvedValue(undefined);
    const { result } = renderHook(() => useProgramStatistics("program-1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.canExport).toBe(true));
    expect(result.current.isSearching).toBe(false);

    act(() => {
      result.current.setSearch("  Zero ");
      result.current.setActivity(ParticipantActivityFilter.NotTaking);
    });
    expect(result.current.isSearching).toBe(true);
    act(() => result.current.exportFile(SessionsExportFormat.Xlsx));

    await waitFor(() =>
      expect(downloadProgramStatistics).toHaveBeenCalledWith(
        "program-1",
        SessionsExportFormat.Xlsx,
        { activity: ParticipantActivityFilter.NotTaking },
      ),
    );
  });

  it("exports the chosen format and toasts an error when export fails", async () => {
    vi.mocked(downloadProgramStatistics).mockRejectedValue(
      new Error("İstatistik indirilemedi"),
    );
    const { result } = renderHook(() => useProgramStatistics("program-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.canExport).toBe(true));

    act(() => result.current.exportFile(SessionsExportFormat.Xlsx));

    await waitFor(() =>
      expect(downloadProgramStatistics).toHaveBeenCalledWith(
        "program-1",
        SessionsExportFormat.Xlsx,
        {},
      ),
    );
    await waitFor(() =>
      expect(
        useToastStore.getState().toasts.map((toast) => toast.message),
      ).toContain("İstatistik indirilemedi"),
    );
  });
});
