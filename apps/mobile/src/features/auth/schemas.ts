import { z } from 'zod';

import { errorMessages } from '@/lib/errors';

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, errorMessages.emailRequired)
    .pipe(z.email(errorMessages.emailInvalid)),
  password: z.string().min(1, errorMessages.passwordRequired),
});

export type SignInValues = z.output<typeof signInSchema>;

export const changePasswordSchema = z
  .object({
    password: z
      .string()
      .min(1, errorMessages.newPasswordRequired)
      .min(8, errorMessages.passwordTooShort)
      .max(72, errorMessages.passwordTooLong),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: errorMessages.passwordMismatch,
  });

export type ChangePasswordValues = z.output<typeof changePasswordSchema>;
