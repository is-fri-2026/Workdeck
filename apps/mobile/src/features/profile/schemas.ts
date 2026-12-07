import { z } from 'zod';

import { errorMessages } from '@/lib/errors';

export const ownPasswordSchema = z
  .object({
    current: z.string().min(1, errorMessages.currentPasswordRequired),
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
  })
  .refine((v) => v.password !== v.current, {
    path: ['password'],
    message: errorMessages.sameAsCurrentPassword,
  });

export type OwnPasswordValues = z.output<typeof ownPasswordSchema>;

export const changeEmailSchema = (currentEmail: string) =>
  z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, errorMessages.newEmailRequired)
      .pipe(z.email(errorMessages.emailInvalid))
      .refine((v) => v !== currentEmail.trim().toLowerCase(), errorMessages.sameEmail),
    currentPassword: z.string().min(1, errorMessages.currentPasswordRequired),
  });

export type ChangeEmailValues = z.output<ReturnType<typeof changeEmailSchema>>;
