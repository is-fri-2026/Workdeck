import { z } from "zod";

/** Shared by the form (field messages) and the Server Action (server check). */
export const signInSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }),
  password: z.string().min(1, { error: "Enter your password." }),
});

export type SignInValues = z.infer<typeof signInSchema>;
