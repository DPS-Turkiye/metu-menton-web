import { z } from "zod";

import { clientText } from "@/i18n/client-texts";
import { PASSWORD_MIN_LENGTH } from "@/interfaces/auth";

// Each message is read when the check fails, so it follows the language the app is shown in.
const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, {
    error: () => clientText("passwordTooShort", { min: PASSWORD_MIN_LENGTH }),
  })
  .regex(/\p{Ll}/u, { error: () => clientText("passwordNoLowercase") })
  .regex(/\p{Lu}/u, { error: () => clientText("passwordNoUppercase") })
  .regex(/\d/, { error: () => clientText("passwordNoDigit") })
  .regex(/[^\p{L}\p{N}]/u, { error: () => clientText("passwordNoSymbol") });

export function passwordStrengthError(password: string): string | null {
  if (!password) return null;
  const parsed = passwordSchema.safeParse(password);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? null);
}
