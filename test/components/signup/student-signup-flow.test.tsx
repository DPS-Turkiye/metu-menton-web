import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StudentSignupFlow } from "@/components/signup/student-signup-flow";
import { STUDENT_KINDS_QUERY_KEY } from "@/hooks/use-student-kinds";
import { StudentProgramKind } from "@/interfaces/program";
import { StudentYear } from "@/interfaces/student-signup";
import { ClientApiError } from "@/lib/client/api";
import { registerStudent } from "@/lib/client/auth";
import { getRunningStudentKinds } from "@/lib/client/student-programs";
import {
  ACCOUNT_ALREADY_REGISTERED,
  EMAIL_ALREADY_REGISTERED,
  ISKUR_ANSWER_REQUIRED,
} from "@/lib/const";
import {
  createFirebaseAccount,
  currentFirebaseAccount,
  currentIdToken,
  reloadAndCheckEmailVerified,
} from "@/lib/firebase/auth";
import { backendUser } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

const push = vi.fn();
const login = vi.fn();
let searchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => searchParams,
}));

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ login }),
}));

vi.mock("@/lib/client/auth", () => ({
  registerStudent: vi.fn(),
}));

vi.mock("@/lib/client/student-programs", () => ({
  getRunningStudentKinds: vi.fn(),
}));

vi.mock("@/lib/firebase/auth", () => ({
  createFirebaseAccount: vi.fn(),
  currentFirebaseAccount: vi.fn(),
  currentIdToken: vi.fn(),
  reloadAndCheckEmailVerified: vi.fn(),
  resendVerificationEmail: vi.fn(),
  describeAuthError: (error: unknown) =>
    error instanceof Error ? error.message : "Kimlik doğrulama tamamlanamadı.",
}));

const PASSWORD = "Guclu-Sifre1";

async function fillProfile(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Ad/), "Deniz");
  await user.type(screen.getByLabelText(/^Soyad/), "Kaya");
  await user.selectOptions(screen.getByLabelText(/^Bölüm/), "Fizik");
  await user.selectOptions(screen.getByLabelText(/^Sınıf/), "3. sınıf");
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  email = "deniz@metu.edu.tr",
) {
  await fillProfile(user);
  await user.type(screen.getByLabelText(/^E-posta/), email);
  await user.type(screen.getByLabelText(/^Şifre \*/), PASSWORD);
  await user.type(screen.getByLabelText(/^Şifre tekrar/), PASSWORD);
}

async function verifyAndContinue(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole("button", { name: "Maili doğruladım, devam et" }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  searchParams = new URLSearchParams();
  vi.mocked(createFirebaseAccount).mockResolvedValue("new-token");
  vi.mocked(currentIdToken).mockResolvedValue("verified-token");
  vi.mocked(reloadAndCheckEmailVerified).mockResolvedValue(true);
  vi.mocked(registerStudent).mockResolvedValue(backendUser());
  vi.mocked(getRunningStudentKinds).mockResolvedValue([
    StudentProgramKind.Iskur,
  ]);
  login.mockResolvedValue({});
});

describe("ODTÜ student sign-up", () => {
  it("creates the login, waits for the verified address, then registers and signs the student in", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<StudentSignupFlow />);

    expect(
      screen.getByRole("heading", { name: "ODTÜ öğrenci kaydı" }),
    ).toBeInTheDocument();
    await fillForm(user, " deniz@metu.edu.tr ");
    await user.click(screen.getByRole("button", { name: "Kayıt ol" }));

    expect(createFirebaseAccount).toHaveBeenCalledWith(
      " deniz@metu.edu.tr ",
      PASSWORD,
    );
    expect(
      await screen.findByRole("heading", { name: "E-postanı doğrula" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/deniz@metu.edu.tr/)).toBeInTheDocument();
    expect(registerStudent).not.toHaveBeenCalled();

    await verifyAndContinue(user);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/workspace"));
    expect(registerStudent).toHaveBeenCalledWith(
      {
        firstName: "Deniz",
        lastName: "Kaya",
        department: "Fizik",
        year: StudentYear.Year3,
        iskurStudent: null,
      },
      "verified-token",
    );
    expect(login).toHaveBeenCalledWith("verified-token");
  });

  it("offers ODTÜ's departments by faculty and no longer offers year 5 or later", () => {
    renderWithQueryClient(<StudentSignupFlow />);

    const department = screen.getByLabelText(/^Bölüm/);
    expect(department.tagName).toBe("SELECT");
    expect(
      within(department).getByRole("group", { name: "Mühendislik Fakültesi" }),
    ).toContainElement(
      within(department).getByRole("option", {
        name: "Bilgisayar Mühendisliği",
      }),
    );
    expect(
      within(department).getByRole("option", {
        name: "Fen Bilimleri Enstitüsü",
      }),
    ).toBeInTheDocument();

    const year = screen.getByLabelText(/^Sınıf/);
    expect(
      within(year).queryByRole("option", { name: "5. sınıf ve üstü" }),
    ).toBeNull();
    expect(
      within(year).getByRole("option", { name: "4. sınıf" }),
    ).toBeInTheDocument();
  });

  it("asks for an ODTÜ address before anything is sent", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<StudentSignupFlow />);

    await fillForm(user, "deniz@example.test");

    expect(screen.getByRole("alert")).toHaveTextContent("@metu.edu.tr");
    expect(screen.getByRole("button", { name: "Kayıt ol" })).toBeDisabled();
    expect(createFirebaseAccount).not.toHaveBeenCalled();
  });

  it("shows Firebase's refusal and stays on the form", async () => {
    vi.mocked(createFirebaseAccount).mockRejectedValue(
      new Error("Bu e-posta adresi zaten kullanılıyor."),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<StudentSignupFlow />);

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Kayıt ol" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bu e-posta adresi zaten kullanılıyor.",
    );
    expect(screen.getByLabelText(/^E-posta/)).toBeInTheDocument();
  });

  it.each([ACCOUNT_ALREADY_REGISTERED, EMAIL_ALREADY_REGISTERED])(
    "signs in when the backend already has the account (%s)",
    async (code) => {
      vi.mocked(registerStudent).mockRejectedValue(
        new ClientApiError("Zaten kayıtlı.", 400, code),
      );
      const user = userEvent.setup();
      renderWithQueryClient(<StudentSignupFlow />);

      await fillForm(user);
      await user.click(screen.getByRole("button", { name: "Kayıt ol" }));
      await verifyAndContinue(user);

      await waitFor(() => expect(push).toHaveBeenCalledWith("/workspace"));
      expect(login).toHaveBeenCalledWith("verified-token");
    },
  );

  it("shows why sign-up is closed and lets the student try again without retyping", async () => {
    vi.mocked(registerStudent).mockRejectedValueOnce(
      new ClientApiError(
        "Kayıt şu an açık değil. Koordinatörle iletişime geç.",
        409,
        "NO_STUDENT_PROGRAM",
      ),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<StudentSignupFlow />);

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Kayıt ol" }));
    await verifyAndContinue(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kayıt şu an açık değil.",
    );
    expect(screen.queryByLabelText(/^E-posta/)).toBeNull();
    expect(screen.getByLabelText(/^Bölüm/)).toHaveValue("Fizik");
    expect(login).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Kaydı tamamla" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/workspace"));
    expect(registerStudent).toHaveBeenCalledTimes(2);
  });

  describe("resumed from /login", () => {
    beforeEach(() => {
      searchParams = new URLSearchParams({ resume: "1" });
    });

    it("asks a verified login without an account only for its profile", async () => {
      vi.mocked(currentFirebaseAccount).mockResolvedValue({
        email: "deniz@metu.edu.tr",
        fullName: "",
        verified: true,
      });
      const user = userEvent.setup();
      renderWithQueryClient(<StudentSignupFlow />);

      expect(
        await screen.findByRole("heading", { name: "Kaydını tamamla" }),
      ).toBeInTheDocument();
      expect(screen.getByText(/deniz@metu.edu.tr/)).toBeInTheDocument();
      expect(screen.queryByLabelText(/^Şifre/)).toBeNull();
      const finish = screen.getByRole("button", { name: "Kaydı tamamla" });
      expect(finish).toBeDisabled();

      await fillProfile(user);
      await user.click(finish);

      await waitFor(() => expect(push).toHaveBeenCalledWith("/workspace"));
      expect(registerStudent).toHaveBeenCalledWith(
        expect.objectContaining({ department: "Fizik" }),
        "verified-token",
      );
    });

    it("sends an unverified login to verify first, then to its profile", async () => {
      vi.mocked(currentFirebaseAccount).mockResolvedValue({
        email: "deniz@metu.edu.tr",
        fullName: "",
        verified: false,
      });
      const user = userEvent.setup();
      renderWithQueryClient(<StudentSignupFlow />);

      await verifyAndContinue(user);

      expect(
        await screen.findByRole("heading", { name: "Kaydını tamamla" }),
      ).toBeInTheDocument();
      expect(registerStudent).not.toHaveBeenCalled();
    });

    it("starts over when no login is left", async () => {
      vi.mocked(currentFirebaseAccount).mockResolvedValue(null);
      renderWithQueryClient(<StudentSignupFlow />);

      expect(screen.getByRole("status")).toHaveTextContent(
        "Oturum kontrol ediliyor",
      );
      expect(
        await screen.findByRole("heading", { name: "ODTÜ öğrenci kaydı" }),
      ).toBeInTheDocument();
    });

    it("falls back to the form when the saved login cannot be read", async () => {
      vi.mocked(currentFirebaseAccount).mockRejectedValue(new Error("offline"));
      renderWithQueryClient(<StudentSignupFlow />);

      expect(
        await screen.findByRole("heading", { name: "ODTÜ öğrenci kaydı" }),
      ).toBeInTheDocument();
    });

    it("tells the student when the session has run out", async () => {
      vi.mocked(currentFirebaseAccount).mockResolvedValue({
        email: "deniz@metu.edu.tr",
        fullName: "",
        verified: true,
      });
      vi.mocked(currentIdToken).mockResolvedValue(null);
      const user = userEvent.setup();
      renderWithQueryClient(<StudentSignupFlow />);

      await screen.findByRole("heading", { name: "Kaydını tamamla" });
      await fillProfile(user);
      await user.click(screen.getByRole("button", { name: "Kaydı tamamla" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Oturumunuz sona erdi",
      );
      expect(registerStudent).not.toHaveBeenCalled();
    });
  });

  it("names the departments in English but keeps the stored Turkish value", () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <StudentSignupFlow />
      </InLocale>,
    );

    expect(
      screen.getByRole("option", { name: "Computer Engineering" }),
    ).toHaveValue("Bilgisayar Mühendisliği");
    expect(
      screen.queryByRole("option", { name: "Bilgisayar Mühendisliği" }),
    ).not.toBeInTheDocument();
  });

  it("gives the password rules in English when that is the chosen language", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <StudentSignupFlow />
      </InLocale>,
    );

    expect(
      await screen.findByText(
        "At least 8 characters, with an uppercase letter, a lowercase letter, a number and a special character.",
      ),
    ).toBeInTheDocument();
  });
});

describe("ODTÜ student sign-up › the İŞKUR question", () => {
  const question = { name: /İŞKUR öğrencisi misin/ };
  const no = { name: /Hayır, İŞKUR öğrencisi değilim/ };

  it("is not asked while only the İŞKUR program runs", async () => {
    const { queryClient } = renderWithQueryClient(<StudentSignupFlow />);

    await waitFor(() =>
      expect(queryClient.getQueryData(STUDENT_KINDS_QUERY_KEY)).toEqual([
        StudentProgramKind.Iskur,
      ]),
    );
    expect(screen.queryByRole("group", question)).toBeNull();
  });

  it("is asked, and sent, once a program outside İŞKUR runs too", async () => {
    vi.mocked(getRunningStudentKinds).mockResolvedValue([
      StudentProgramKind.Iskur,
      StudentProgramKind.PeerMentoring,
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(<StudentSignupFlow />);

    expect(await screen.findByRole("group", question)).toBeInTheDocument();
    await fillForm(user);
    const submit = screen.getByRole("button", { name: "Kayıt ol" });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole("radio", no));
    await user.click(submit);
    await verifyAndContinue(user);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/workspace"));
    expect(registerStudent).toHaveBeenCalledWith(
      expect.objectContaining({ iskurStudent: false }),
      "verified-token",
    );
  });

  it("says sign-up is not open for a program that does not run, before a login is made", async () => {
    vi.mocked(getRunningStudentKinds).mockResolvedValue([
      StudentProgramKind.PeerMentoring,
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(<StudentSignupFlow />);

    await user.click(
      await screen.findByRole("radio", { name: /Evet, İŞKUR öğrencisiyim/ }),
    );
    await fillForm(user);

    expect(
      screen.getByText("Bu program için kayıtlar henüz açılmadı."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Kayıt ol" })).toBeDisabled();
  });

  it("appears when the program started while the form was open", async () => {
    vi.mocked(registerStudent).mockRejectedValue(
      new ClientApiError("Cevap gerekli.", 400, ISKUR_ANSWER_REQUIRED),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<StudentSignupFlow />);
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Kayıt ol" }));
    vi.mocked(getRunningStudentKinds).mockResolvedValue([
      StudentProgramKind.Iskur,
      StudentProgramKind.PeerMentoring,
    ]);
    await verifyAndContinue(user);

    expect(await screen.findByRole("group", question)).toBeInTheDocument();
  });
});
