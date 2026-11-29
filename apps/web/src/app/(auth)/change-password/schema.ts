import { z } from "zod";

/**
 * The first sign-in: a new password and its confirmation, without the
 * current password (decision 21). Shared by the form and the Server Action.
 */
export const changePasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, { error: "Use at least 8 characters." })
      // Auth stores passwords with bcrypt, which reads at most 72 bytes.
      .max(72, { error: "Use at most 72 characters." }),
    confirm: z.string().min(1, { error: "Repeat the new password." }),
  })
  .refine((values) => values.password === values.confirm, {
    path: ["confirm"],
    error: "The passwords do not match.",
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
