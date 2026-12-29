import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramSettingsView } from "@/components/coordinator/program-settings-view";
import {
  ProgramLifecycle,
  type CoordinatorProgramDetail,
} from "@/interfaces/coordinator-program";
import {
  ProgramBlockerKind,
  ProgramFeature,
  ProgramType,
} from "@/interfaces/program";
import { ClientApiError } from "@/lib/client/api";
import {
  getCoordinatorProgram,
  getProgramEligibleEmails,
  setCoordinatorProgramPeerRequests,
  setProgramCoordinatorFeatures,
  updateCoordinatorProgramFeatures,
} from "@/lib/client/coordinator-programs";
import {
  coordinatorPeerDetail,
  coordinatorProgramDetail,
} from "@test/fixtures/coordinator-programs";
import { renderWithQueryClient } from "@test/test-utils";

// The settings body is the same in both editions; the Teknokent header needs the fewest mocks.
vi.mock("@/hooks/use-edition", async () => {
  const { Edition } = await import("@/interfaces/edition");
  return { useEdition: () => Edition.Teknokent };
});
vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/coordinator/programs/program-1/settings"),
}));
vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorProgram: vi.fn(),
  getProgramEligibleEmails: vi.fn(),
  updateCoordinatorProgramFeatures: vi.fn(),
  setProgramCoordinatorFeatures: vi.fn(),
  removeProgramCoordinator: vi.fn(),
  setCoordinatorProgramPeerRequests: vi.fn(),
}));
vi.mock("@/components/coordinator/program-training-editor", () => ({
  ProgramTrainingEditor: () => <p>Eğitim düzenleyici</p>,
}));
vi.mock("@/components/coordinator/program-peer-categories-section", () => ({
  ProgramPeerCategories: () => <p>Kategoriler</p>,
}));
vi.mock("@/components/coordinator/program-curriculum-section", () => ({
  ProgramCurriculumSection: () => null,
}));

function semester(
  features: ProgramFeature[],
  myFeatures: ProgramFeature[] = features,
  lifecycle = ProgramLifecycle.Draft,
): CoordinatorProgramDetail {
  const detail = coordinatorProgramDetail();
  return {
    ...detail,
    program: {
      ...detail.program,
      type: ProgramType.Semester,
      features,
      myFeatures,
      lifecycle,
    },
  };
}

const ALL = [
  ProgramFeature.PeerMentoring,
  ProgramFeature.OfficeHours,
  ProgramFeature.Iskur,
];

async function featuresRegion() {
  return screen.findByRole("region", { name: "Program özellikleri" });
}

describe("Program Ayarları of a semester", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProgramEligibleEmails).mockResolvedValue([]);
    vi.mocked(usePathname).mockReturnValue(
      "/coordinator/programs/program-1/settings",
    );
  });

  it("lists the semester's features and the peer sections it runs", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      semester([ProgramFeature.PeerMentoring, ProgramFeature.Iskur]),
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    const features = await featuresRegion();
    expect(
      within(features).getByRole("switch", { name: /^Akran Mentörlüğü/ }),
    ).toBeChecked();
    expect(
      within(features).getByRole("switch", { name: /^İŞKUR/ }),
    ).toBeChecked();
    expect(
      within(features).getByRole("switch", { name: /^Office Hours/ }),
    ).not.toBeChecked();
    expect(screen.getByText("Eğitim düzenleyici")).toBeInTheDocument();
    expect(screen.getByText("Kategoriler")).toBeInTheDocument();
  });

  it("leaves the peer sections out for a coordinator of Office Hours only", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      semester(
        [ProgramFeature.PeerMentoring, ProgramFeature.OfficeHours],
        [ProgramFeature.OfficeHours],
      ),
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    await featuresRegion();
    expect(screen.queryByText("Eğitim düzenleyici")).not.toBeInTheDocument();
    expect(screen.queryByText("Kategoriler")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Akran Mentoru eğitimi" }),
    ).not.toBeInTheDocument();
  });

  it("lets a coordinator switch a draft's features and saves them on their own", async () => {
    const user = userEvent.setup();
    vi.mocked(getCoordinatorProgram).mockResolvedValue(semester(ALL));
    vi.mocked(updateCoordinatorProgramFeatures).mockResolvedValue(
      semester([ProgramFeature.OfficeHours]),
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    const features = await featuresRegion();
    const save = within(features).getByRole("button", {
      name: "Özellikleri kaydet",
    });
    expect(save).toBeDisabled();
    await user.click(
      within(features).getByRole("switch", { name: /^Akran Mentörlüğü/ }),
    );
    expect(
      within(features).getByRole("switch", { name: /^İŞKUR/ }),
    ).not.toBeChecked();
    await user.click(save);

    expect(updateCoordinatorProgramFeatures).toHaveBeenCalledWith("program-1", [
      ProgramFeature.OfficeHours,
    ]);
    expect(
      await screen.findByText("Program özellikleri kaydedildi."),
    ).toBeInTheDocument();
  });

  it("keeps at least one feature on", async () => {
    const user = userEvent.setup();
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      semester([ProgramFeature.OfficeHours]),
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    const features = await featuresRegion();
    await user.click(
      within(features).getByRole("switch", { name: /^Office Hours/ }),
    );
    expect(within(features).getByRole("status")).toHaveTextContent(
      "En az bir özellik açık kalmalı.",
    );
    expect(
      within(features).getByRole("button", { name: "Özellikleri kaydet" }),
    ).toBeDisabled();
  });

  it("closes the switches for a coordinator once the semester has started", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      semester(ALL, ALL, ProgramLifecycle.Active),
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    const features = await featuresRegion();
    expect(
      within(features).getByText(
        "Program başladı; özellikleri artık yönetici değiştirir.",
      ),
    ).toBeInTheDocument();
    for (const toggle of within(features).getAllByRole("switch")) {
      expect(toggle).toBeDisabled();
    }
    expect(
      within(features).queryByRole("button", { name: "Özellikleri kaydet" }),
    ).not.toBeInTheDocument();
  });

  it("shows the admin what open work keeps a feature on after launch", async () => {
    const user = userEvent.setup();
    vi.mocked(usePathname).mockReturnValue(
      "/admin/programs/program-1/settings",
    );
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      semester(ALL, ALL, ProgramLifecycle.Active),
    );
    vi.mocked(updateCoordinatorProgramFeatures).mockRejectedValue(
      new ClientApiError("Açık işler var.", 409, "PROGRAM_WORK_OPEN", {}, [
        {
          kind: ProgramBlockerKind.ActiveMentorship,
          feature: ProgramFeature.PeerMentoring,
          count: 2,
        },
        {
          kind: ProgramBlockerKind.IskurPlacement,
          feature: ProgramFeature.Iskur,
          count: 1,
        },
      ]),
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    const features = await featuresRegion();
    await user.click(
      within(features).getByRole("switch", { name: /^Akran Mentörlüğü/ }),
    );
    await user.click(
      within(features).getByRole("button", { name: "Özellikleri kaydet" }),
    );

    const refusal = await within(features).findByRole("alert");
    expect(refusal).toHaveTextContent("Kapatılamadı; açık işler var:");
    expect(
      within(refusal).getByText("Akran Mentörlüğü: 2 süren mentorluk"),
    ).toBeInTheDocument();
    expect(
      within(refusal).getByText("İŞKUR: 1 İŞKUR yerleştirmesi"),
    ).toBeInTheDocument();

    await user.click(within(features).getByRole("button", { name: "Vazgeç" }));
    expect(within(features).queryByRole("alert")).not.toBeInTheDocument();
    expect(
      within(features).getByRole("switch", { name: /^Akran Mentörlüğü/ }),
    ).toBeChecked();
  });

  it("starts the switches again from a refetch that brings other features", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(semester(ALL));
    const { queryClient } = renderWithQueryClient(
      <ProgramSettingsView programId="program-1" />,
    );
    await featuresRegion();

    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      semester([ProgramFeature.OfficeHours]),
    );
    await queryClient.invalidateQueries();

    await waitFor(() =>
      expect(
        screen.getByRole("switch", { name: /^Akran Mentörlüğü/ }),
      ).not.toBeChecked(),
    );
    expect(
      screen.getByRole("button", { name: "Özellikleri kaydet" }),
    ).toBeDisabled();
  });

  describe("coordinators per feature", () => {
    function withCoordinators(): CoordinatorProgramDetail {
      return {
        ...semester([ProgramFeature.PeerMentoring, ProgramFeature.OfficeHours]),
        coordinators: [
          {
            id: "c-1",
            fullName: "Elif Demir",
            owner: true,
            features: [
              ProgramFeature.PeerMentoring,
              ProgramFeature.OfficeHours,
            ],
          },
          {
            id: "c-2",
            fullName: "Burcu Şen",
            owner: false,
            features: [ProgramFeature.OfficeHours],
          },
        ],
      };
    }

    it("lets the admin switch which features a coordinator runs, keeping at least one", async () => {
      const user = userEvent.setup();
      vi.mocked(usePathname).mockReturnValue(
        "/admin/programs/program-1/settings",
      );
      vi.mocked(getCoordinatorProgram).mockResolvedValue(withCoordinators());
      vi.mocked(setProgramCoordinatorFeatures).mockResolvedValue([]);
      renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

      const burcu = await screen.findByRole("group", {
        name: "Burcu Şen hangi özellikleri yürütür",
      });
      const officeHours = within(burcu).getByRole("button", {
        name: "Office Hours",
      });
      expect(officeHours).toHaveAttribute("aria-pressed", "true");
      expect(officeHours).toBeDisabled();
      expect(
        within(burcu).queryByRole("button", { name: "İŞKUR" }),
      ).not.toBeInTheDocument();

      const owner = screen.getByRole("group", {
        name: "Elif Demir hangi özellikleri yürütür",
      });
      expect(within(owner).queryByRole("button")).not.toBeInTheDocument();
      expect(within(owner).getByText("Office Hours")).toBeInTheDocument();

      await user.click(
        within(burcu).getByRole("button", { name: "Akran Mentörlüğü" }),
      );
      expect(setProgramCoordinatorFeatures).toHaveBeenCalledWith(
        "program-1",
        "c-2",
        [ProgramFeature.PeerMentoring, ProgramFeature.OfficeHours],
      );
    });

    it("keeps the switches closed until the saved features are read again", async () => {
      const user = userEvent.setup();
      vi.mocked(usePathname).mockReturnValue(
        "/admin/programs/program-1/settings",
      );
      vi.mocked(getCoordinatorProgram).mockResolvedValue(withCoordinators());
      let reread: (detail: CoordinatorProgramDetail) => void = () => undefined;
      vi.mocked(setProgramCoordinatorFeatures).mockImplementation(async () => {
        vi.mocked(getCoordinatorProgram).mockReturnValue(
          new Promise((resolve) => {
            reread = resolve;
          }),
        );
        return [];
      });
      renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

      const burcu = await screen.findByRole("group", {
        name: "Burcu Şen hangi özellikleri yürütür",
      });
      await user.click(
        within(burcu).getByRole("button", { name: "Akran Mentörlüğü" }),
      );
      expect(
        within(burcu).getByRole("button", { name: "Akran Mentörlüğü" }),
      ).toBeDisabled();

      const saved = withCoordinators();
      reread({
        ...saved,
        coordinators: saved.coordinators.map((coordinator) =>
          coordinator.id === "c-2"
            ? {
                ...coordinator,
                features: [
                  ProgramFeature.PeerMentoring,
                  ProgramFeature.OfficeHours,
                ],
              }
            : coordinator,
        ),
      });
      const after = await screen.findByRole("group", {
        name: "Burcu Şen hangi özellikleri yürütür",
      });
      await waitFor(() =>
        expect(
          within(after).getByRole("button", { name: "Office Hours" }),
        ).toBeEnabled(),
      );
      expect(
        within(after).getByRole("button", { name: "Akran Mentörlüğü" }),
      ).toHaveAttribute("aria-pressed", "true");
    });

    it("draws no switches when the backend does not say which features coordinators run", async () => {
      vi.mocked(usePathname).mockReturnValue(
        "/admin/programs/program-1/settings",
      );
      const detail = withCoordinators();
      vi.mocked(getCoordinatorProgram).mockResolvedValue({
        ...detail,
        coordinators: detail.coordinators.map(({ id, fullName, owner }) => ({
          id,
          fullName,
          owner,
        })),
      });
      renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

      expect(await screen.findByText("Burcu Şen")).toBeInTheDocument();
      expect(
        screen.queryByRole("group", {
          name: "Burcu Şen hangi özellikleri yürütür",
        }),
      ).not.toBeInTheDocument();
    });

    it("shows a coordinator each colleague's features without switches", async () => {
      vi.mocked(getCoordinatorProgram).mockResolvedValue(withCoordinators());
      renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

      const burcu = await screen.findByRole("group", {
        name: "Burcu Şen hangi özellikleri yürütür",
      });
      expect(within(burcu).queryByRole("button")).not.toBeInTheDocument();
      expect(within(burcu).getByText("Office Hours")).toBeInTheDocument();
      expect(
        within(burcu).queryByText("Akran Mentörlüğü"),
      ).not.toBeInTheDocument();
    });
  });
});

describe("ProgramSettingsView › Mentorluk talepleri", () => {
  const peerSemester = (requestsOpen: boolean | null) => ({
    ...semester(
      [ProgramFeature.PeerMentoring],
      [ProgramFeature.PeerMentoring],
      ProgramLifecycle.Active,
    ),
    peer: coordinatorPeerDetail({ requestsOpen }),
  });
  const requestsSwitch = {
    name: /Öğrenciler mentorluk talebi gönderebilsin/,
  };

  it("opens the requests at once", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(peerSemester(false));
    vi.mocked(setCoordinatorProgramPeerRequests).mockResolvedValue(
      peerSemester(true),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    const toggle = await screen.findByRole("switch", requestsSwitch);
    expect(toggle).not.toBeChecked();
    await user.click(toggle);

    expect(setCoordinatorProgramPeerRequests).toHaveBeenCalledWith(
      "program-1",
      true,
    );
    await waitFor(() => {
      expect(screen.getByRole("switch", requestsSwitch)).toBeChecked();
    });
  });

  it("stays as it was when the change is refused", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(peerSemester(true));
    vi.mocked(setCoordinatorProgramPeerRequests).mockRejectedValue(
      new Error("Olmadı"),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    await user.click(await screen.findByRole("switch", requestsSwitch));

    expect(await screen.findByText("Olmadı")).toBeInTheDocument();
    expect(screen.getByRole("switch", requestsSwitch)).toBeChecked();
  });

  it("has no such switch in the İŞKUR program", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(peerSemester(null));
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    expect(
      await screen.findByRole("region", { name: "Program özellikleri" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch", requestsSwitch)).toBeNull();
  });
});
