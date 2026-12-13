import { z } from "zod";

/** Shared by the form (field messages) and the /sign-in Route Handler (server check). */
export const signInSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }),
  password: z.string().min(1, { error: "Enter your password." }),
});

export type SignInValues = z.infer<typeof signInSchema>;

/** What `POST /sign-in` answers with. */
export type SignInResult = { ok: true; home: string } | { ok: false; error: string };
