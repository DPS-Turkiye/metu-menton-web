import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IskurOnboardingView } from "@/components/iskur/onboarding-view";
import { IskurDocumentSlot } from "@/interfaces/iskur-onboarding";
import { ClientApiError } from "@/lib/client/api";
import {
  getIskurOnboarding,
  removeIskurOnboardingDocument,
  saveIskurOnboardingDraft,
  submitIskurOnboarding,
  uploadIskurOnboardingDocument,
} from "@/lib/client/iskur-onboarding";
import {
  completeForm,
  emptyForm,
  onboarding,
} from "@test/fixtures/iskur-onboarding";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    session: { fullName: "Mert Demir" },
    logout: vi.fn(async () => undefined),
  }),
}));
vi.mock("@/lib/client/iskur-onboarding", () => ({
  getIskurOnboarding: vi.fn(),
  removeIskurOnboardingDocument: vi.fn(),
  saveIskurOnboardingDraft: vi.fn(),
  submitIskurOnboarding: vi.fn(),
  uploadIskurOnboardingDocument: vi.fn(),
}));

describe("IskurOnboardingView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding());
    vi.mocked(saveIskurOnboardingDraft).mockImplementation(async (input) =>
      onboarding(
        emptyForm({ ...input, documents: { cv: null, transcript: null } }),
      ),
    );
  });

  it("welcomes the intern (Figma 01) and starts the form", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<IskurOnboardingView />);
    expect(
      await screen.findByRole("heading", {
        name: "Hoş geldin Mert, seni ekibine yerleştirelim",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2 birim ve 4 tematik ekipte/)).toBeInTheDocument();
    expect(screen.getByText("Kesinleşme")).toBeInTheDocument();
    const prepare = screen.getByText(
      "Başlamadan önce yanında olsun",
    ).nextElementSibling;
    if (!(prepare instanceof HTMLElement)) throw new Error("no prepare list");
    expect(within(prepare).getAllByRole("listitem")).toHaveLength(4);
    expect(
      within(prepare).getByText("Güncel CV’n (PDF, en fazla 10 MB)"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Sonra hatırlat" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Forma başla" }));
    expect(
      screen.getByRole("heading", { name: "Haftada kaç gün gelebilirsin?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Yardım" })).toHaveAttribute(
      "href",
      "mailto:info@menton.com.tr",
    );
  });

  it("walks the work days step (Figma 02) until the hours match", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<IskurOnboardingView />);
    await user.click(
      await screen.findByRole("button", { name: "Forma başla" }),
    );
    const next = screen.getByRole("button", { name: "Devam et" });
    expect(next).toBeDisabled();

    expect(
      screen.getByRole("button", { name: /Birimler ve yetkinlikler/ }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /1 gün/ }));
    expect(screen.getByText("0 takvim günü")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: "Gün ekle (Pazartesi, Salı, Çarşamba, Perşembe, Cuma, Cumartesi, Pazar)",
      }),
    );
    await user.click(
      within(screen.getByRole("group", { name: "Eklenecek gün" })).getByRole(
        "button",
        { name: "Pazartesi" },
      ),
    );
    expect(screen.getByText("1 takvim günü")).toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Haftalık özet" });
    expect(within(summary).getByText("2 sa")).toBeInTheDocument();
    expect(within(summary).getByText("5,5 sa")).toBeInTheDocument();
    expect(
      within(summary).getByText(
        "Toplam tutuyor · 1 gün eşdeğeri, 1 takvim gününe dağıtıldı",
      ),
    ).toBeInTheDocument();
    const start = screen.getByLabelText("Pazartesi başlangıç saati");
    expect(start).toHaveValue("09:00");
    expect(start).toHaveAttribute("type", "text");
    // Typed 24-hour times: "1000" reads 10:00, a bare hour fills in on leaving the field.
    await user.clear(start);
    await user.type(start, "1000");
    expect(start).toHaveValue("10:00");
    const monday = screen.getByRole("group", { name: "Pazartesi" });
    expect(within(monday).getByText("6,5 sa")).toBeInTheDocument();
    await user.clear(start);
    await user.type(start, "9");
    await user.tab();
    expect(start).toHaveValue("09:00");
    expect(within(monday).getByText("7,5 sa")).toBeInTheDocument();
    await user.click(
      within(monday).getByRole("button", { name: "Aralık ekle" }),
    );
    expect(
      within(monday).getByLabelText("Pazartesi 2. aralık başlangıç saati"),
    ).toBeInTheDocument();
    expect(
      within(monday).getByLabelText("Pazartesi 2. aralık bitiş saati"),
    ).toBeInTheDocument();
    await user.click(
      within(monday).getByRole("button", {
        name: "Pazartesi 2. aralığını kaldır",
      }),
    );
    expect(
      within(monday).queryByLabelText("Pazartesi 2. aralık başlangıç saati"),
    ).not.toBeInTheDocument();
    expect(
      within(monday).getByLabelText("Pazartesi başlangıç saati"),
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(
        "Daha önce İŞKUR programlarında kullandığın gün sayısı",
      ),
      "100",
    );
    expect(screen.getByText("Kalan hakkın: 40 gün")).toBeInTheDocument();
    expect(
      screen.getByText("Bu dönem için yeterli (yaklaşık 24 gün gerekir)"),
    ).toBeInTheDocument();
    expect(next).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Birimler ve yetkinlikler/ }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: /Belgeler/ })).toBeDisabled();

    await user.click(next);
    expect(
      await screen.findByRole("heading", {
        name: "Hangi birimde, hangi becerilerle?",
      }),
    ).toBeInTheDocument();
    expect(saveIskurOnboardingDraft).toHaveBeenCalled();
  });

  it("asks the chosen units' skills and team roles (Figma 03)", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(
      onboarding(completeForm({ unitIds: [], skills: [], teamRoles: [] })),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<IskurOnboardingView />);
    await user.click(
      await screen.findByRole("button", { name: "Forma başla" }),
    );
    await user.click(screen.getByRole("button", { name: "Devam et" }));
    await screen.findByRole("heading", {
      name: "Hangi birimde, hangi becerilerle?",
    });

    expect(screen.getByText("Endüstri Mühendisliği")).toBeInTheDocument();
    expect(screen.getByText("3. sınıf")).toBeInTheDocument();
    expect(screen.getAllByText("Seçilmedi · sorular gizli")).toHaveLength(2);
    await user.click(
      screen.getByRole("checkbox", { name: /Kreatif ve Dijital Üretim/ }),
    );
    expect(screen.getByText("1 / 2 seçildi")).toBeInTheDocument();
    expect(
      screen.getByText(/^Teknokent'in görsel iletişimi/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Örnek işleri gör" }),
    ).toBeNull();
    const creativeExamples = screen.getByRole("button", {
      name: "Kreatif ve Dijital Üretim: örnek işler",
    });
    expect(creativeExamples).toHaveAccessibleDescription(
      /Video ve podcast üretimi/,
    );
    expect(creativeExamples).not.toHaveAccessibleDescription(
      /Sponsor ve paydaş iletişimi/,
    );
    await user.click(creativeExamples);
    expect(creativeExamples).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("checkbox", { name: /Kreatif ve Dijital Üretim/ }),
    ).toBeChecked();
    const visual = screen.getByRole("group", {
      name: "Görsel tasarım düzeyi",
    });
    await user.click(within(visual).getByRole("button", { name: "İyi" }));
    await user.click(
      within(
        screen.getByRole("group", { name: "Video ve fotoğraf düzeyi" }),
      ).getByRole("button", { name: "Yok" }),
    );
    await user.click(screen.getByRole("button", { name: "Planlayan" }));
    await user.click(screen.getByRole("button", { name: "Uygulayan" }));
    expect(
      screen.getByRole("button", { name: "Bağlantı kuran" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Devam et" })).toBeEnabled();
  });

  it("closes the documents step while uploads are off, and asks for a CV when they are on", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding(completeForm()));
    const user = userEvent.setup();
    const { unmount } = renderWithQueryClient(<IskurOnboardingView />);
    await user.click(
      await screen.findByRole("button", { name: "Forma başla" }),
    );
    await user.click(screen.getByRole("button", { name: /Belgeler/ }));
    expect(screen.getByText("Belge yükleme şu an kapalı")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Devam et" })).toBeEnabled();
    unmount();

    vi.mocked(getIskurOnboarding).mockResolvedValue(
      onboarding(completeForm(), true),
    );
    vi.mocked(uploadIskurOnboardingDocument).mockResolvedValue(
      onboarding(
        completeForm({
          documents: {
            cv: { fileName: "cv.pdf", sizeBytes: 2048, uploadedAt: "x" },
            transcript: null,
          },
        }),
        true,
      ),
    );
    vi.mocked(removeIskurOnboardingDocument).mockResolvedValue(
      onboarding(completeForm(), true),
    );
    renderWithQueryClient(<IskurOnboardingView />);
    await user.click(
      await screen.findByRole("button", { name: "Forma başla" }),
    );
    await user.click(screen.getByRole("button", { name: /Belgeler/ }));
    expect(screen.getByRole("button", { name: "Devam et" })).toBeDisabled();
    await user.upload(
      screen.getByLabelText("CV seç"),
      new File(["%PDF"], "cv.pdf", { type: "application/pdf" }),
    );
    expect(await screen.findByText("cv.pdf")).toBeInTheDocument();
    expect(screen.getByText("2 KB · Yüklendi")).toBeInTheDocument();
    // A file dropped on the CV that is already there replaces it, rather than the browser opening it.
    const replacement = new File(["%PDF"], "cv-2.pdf", {
      type: "application/pdf",
    });
    fireEvent.drop(screen.getByRole("region", { name: "CV" }), {
      dataTransfer: { files: [replacement] },
    });
    await waitFor(() =>
      expect(uploadIskurOnboardingDocument).toHaveBeenLastCalledWith(
        IskurDocumentSlot.Cv,
        replacement,
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Dosya gereksinimleri" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Devam et" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Kaldır" }));
    const zones = await screen.findAllByText("Dosyayı sürükle ya da");
    expect(zones).toHaveLength(2);

    // Figma 5.3c: a PDF dropped on the transcript's zone is uploaded as the transcript.
    const transcriptZone = zones[1]?.closest("div");
    if (!transcriptZone) throw new Error("Expected the transcript's zone.");
    const transcript = new File(["%PDF"], "not.pdf", {
      type: "application/pdf",
    });
    fireEvent.drop(transcriptZone, { dataTransfer: { files: [transcript] } });
    await waitFor(() =>
      expect(uploadIskurOnboardingDocument).toHaveBeenLastCalledWith(
        IskurDocumentSlot.Transcript,
        transcript,
      ),
    );
  });

  it("checks the leadership application (Figma 04) and sends the form from the preview", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding(completeForm()));
    vi.mocked(submitIskurOnboarding).mockResolvedValue(
      onboarding(
        completeForm({
          submittedAt: "2026-11-19T10:00:00Z",
          leadership: {
            wants: true,
            motivation: "Planlamayı severim.",
            experience: "Tanıtım ekibi",
            conflict: "Konuşurum",
          },
        }),
      ),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<IskurOnboardingView />);
    await user.click(
      await screen.findByRole("button", { name: "Forma başla" }),
    );
    await user.click(screen.getByRole("button", { name: /Liderlik/ }));
    await user.click(
      screen.getByRole("switch", { name: "Ekip lideri olmak istiyorum" }),
    );
    expect(screen.getByText("3 gün seçtin")).toBeInTheDocument();
    expect(screen.getByText("Belge yükleme kapalı")).toBeInTheDocument();
    expect(screen.getAllByText("0 / 500")).toHaveLength(3);
    await user.type(
      screen.getByLabelText(/Neden ekip lideri olmak istiyorsun/),
      "Planlamayı severim.",
    );
    expect(screen.getByText("19 / 500")).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(/Daha önce bir ekibi/),
      "Tanıtım ekibi",
    );
    await user.type(screen.getByLabelText(/aksattığında/), "Konuşurum");

    await user.click(screen.getByRole("button", { name: "Devam et" }));
    expect(
      await screen.findByRole("heading", { name: "Kontrol et ve gönder" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Başvuruyorum")).toBeInTheDocument();
    expect(screen.getByText("Fikir üreten · Uygulayan")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Formu gönder" }));
    expect(
      await screen.findByRole("heading", { name: "Formun gönderildi, Mert" }),
    ).toBeInTheDocument();
    // Figma 5.6: an applicant to lead also gets the leadership interview between review and team assignment.
    const region = screen.getByRole("region", { name: "Sırada ne var?" });
    expect(within(region).getAllByRole("listitem")).toHaveLength(3);
    expect(within(region).getByText("Liderlik görüşmesi")).toBeInTheDocument();
  });

  it("shows a submitted form without the leadership interview when they did not apply to lead", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(
      onboarding(completeForm({ submittedAt: "2026-11-19T10:00:00Z" })),
    );
    renderWithQueryClient(<IskurOnboardingView />);

    const region = await screen.findByRole("region", {
      name: "Sırada ne var?",
    });
    expect(within(region).getAllByRole("listitem")).toHaveLength(2);
    expect(within(region).getByText("Ekip ataması")).toBeInTheDocument();
    expect(screen.queryByText("Liderlik görüşmesi")).toBeNull();
  });

  it("opens a sent form again and sends its changes, without saving half of them", async () => {
    const sent = completeForm({ submittedAt: "2026-11-19T10:00:00Z" });
    vi.mocked(getIskurOnboarding).mockResolvedValue(onboarding(sent));
    vi.mocked(submitIskurOnboarding).mockResolvedValue(onboarding(sent));
    const user = userEvent.setup();
    renderWithQueryClient(<IskurOnboardingView />);

    await user.click(
      await screen.findByRole("button", {
        name: "Gönderdiğim formu görüntüle",
      }),
    );
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toContainElement(
      screen.getByRole("heading", { level: 1 }),
    );
    expect(
      screen.getByRole("button", { name: "Değişiklikleri gönder" }),
    ).toBeDisabled();

    await user.click(
      screen.getByRole("button", { name: "Görev süresi ve günler: düzenle" }),
    );
    const [prior] = screen.getAllByRole("spinbutton");
    if (!prior) throw new Error("Expected the earlier days field.");
    await user.clear(prior);
    await user.type(prior, "5");
    for (let step = 0; step < 4; step += 1) {
      await user.click(screen.getByRole("button", { name: "Devam et" }));
    }
    await user.click(
      screen.getByRole("button", { name: "Değişiklikleri gönder" }),
    );

    expect(saveIskurOnboardingDraft).not.toHaveBeenCalled();
    expect(submitIskurOnboarding).toHaveBeenCalledWith(
      expect.objectContaining({ priorIskurDays: 5 }),
    );
    expect(
      await screen.findByRole("heading", { name: "Formun gönderildi, Mert" }),
    ).toBeInTheDocument();
  });

  it("leaves a sent form as it was on Vazgeç, and keeps its CV", async () => {
    vi.mocked(getIskurOnboarding).mockResolvedValue(
      onboarding(
        completeForm({
          submittedAt: "2026-11-19T10:00:00Z",
          documents: {
            cv: {
              fileName: "cv.pdf",
              sizeBytes: 10,
              uploadedAt: "2026-11-19T10:00:00Z",
            },
            transcript: null,
          },
        }),
        true,
      ),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<IskurOnboardingView />);

    await user.click(
      await screen.findByRole("button", {
        name: "Gönderdiğim formu görüntüle",
      }),
    );
    const card = screen.getByRole("region", { name: "Belgeler" });
    expect(within(card).getByText("cv.pdf")).toBeInTheDocument();
    expect(
      within(card).getByText("Yüklenmedi (isteğe bağlı)"),
    ).toBeInTheDocument();
    await user.click(
      within(card).getByRole("button", { name: "Belgeler: düzenle" }),
    );
    expect(screen.getByText(/cv\.pdf/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kaldır" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(
      screen.getByRole("heading", { name: "Formun gönderildi, Mert" }),
    ).toBeInTheDocument();
    expect(submitIskurOnboarding).not.toHaveBeenCalled();
  });

  it("closes a sent form once its intern is placed, also while it is open", async () => {
    const sent = completeForm({ submittedAt: "2026-11-19T10:00:00Z" });
    const closed = onboarding(sent);
    closed.context.editable = false;
    vi.mocked(getIskurOnboarding).mockResolvedValueOnce(onboarding(sent));
    vi.mocked(getIskurOnboarding).mockResolvedValue(closed);
    vi.mocked(submitIskurOnboarding).mockRejectedValue(
      new ClientApiError("Bir ekibe yerleştirildiniz.", 409),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<IskurOnboardingView />);

    await user.click(
      await screen.findByRole("button", {
        name: "Gönderdiğim formu görüntüle",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Birimler ve yetkinlikler: düzenle" }),
    );
    const [firstRole] = screen.getAllByRole("button", { pressed: true });
    if (!firstRole) throw new Error("Expected a chosen option.");
    await user.click(firstRole);
    await user.click(firstRole);
    for (let step = 0; step < 3; step += 1) {
      await user.click(screen.getByRole("button", { name: "Devam et" }));
    }
    await user.click(
      screen.getByRole("button", { name: "Değişiklikleri gönder" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Formun gönderildi, Mert" }),
    ).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Gönderdiğim formu görüntüle" }),
      ).toBeNull(),
    );
  });

  it("tells someone who is not an intern, and offers a retry when loading fails", async () => {
    vi.mocked(getIskurOnboarding).mockRejectedValue(
      new ClientApiError("yok", 404),
    );
    const { unmount } = renderWithQueryClient(<IskurOnboardingView />);
    expect(
      await screen.findByText("Yerleştirme formu sana açık değil"),
    ).toBeInTheDocument();
    unmount();

    vi.mocked(getIskurOnboarding).mockRejectedValue(
      new ClientApiError("Sunucu hatası", 500),
    );
    renderWithQueryClient(<IskurOnboardingView />);
    expect(
      await screen.findByRole("button", { name: "Yeniden dene" }),
    ).toBeInTheDocument();
  });
});
