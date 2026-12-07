import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import type { z } from 'zod';

// Small Zod resolver for React Hook Form (@hookform/resolvers is not in Tech.md).
// Forms here are flat, so only the first issue per top-level field is kept.
export function zodResolver<S extends z.ZodType<FieldValues>>(
  schema: S,
): Resolver<z.output<S> & FieldValues> {
  return async (values) => {
    const result = await schema.safeParseAsync(values);
    if (result.success) {
      return { values: result.data as z.output<S> & FieldValues, errors: {} };
    }
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      const name = String(issue.path[0] ?? 'root');
      if (!errors[name]) errors[name] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors: errors as FieldErrors<z.output<S> & FieldValues> };
  };
}
