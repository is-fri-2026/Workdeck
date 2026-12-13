import { z } from "zod";
import { emailField } from "@/lib/schemas/fields";

/*
 * Profile settings (MGR-18, A-78, A-79). The `change-email` and
 * `change-own-password` Edge Functions check the same rules again.
 */

/** The current password is only sent to Auth to be checked, so it is never trimmed. */
const currentPasswordField = z
  .string()
  .min(1, { error: "Enter your current password." })
  // Auth stores passwords with bcrypt, which reads at most 72 bytes.
  .max(72, { error: "Use at most 72 characters." });

export const changeEmailSchema = z.object({
  email: emailField,
  current_password: currentPasswordField,
});

export type ChangeEmailValues = z.infer<typeof changeEmailSchema>;

export const changeOwnPasswordSchema = z
  .object({
    current_password: currentPasswordField,
    new_password: z
      .string()
      .min(8, { error: "Use at least 8 characters." })
      .max(72, { error: "Use at most 72 characters." }),
    confirm: z.string().min(1, { error: "Repeat the new password." }),
  })
  .refine((values) => values.new_password === values.confirm, {
    path: ["confirm"],
    error: "The passwords do not match.",
  });

export type ChangeOwnPasswordValues = z.infer<typeof changeOwnPasswordSchema>;
