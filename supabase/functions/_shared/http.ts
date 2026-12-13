/**
 * JSON responses for the Edge Functions. Failures return { "code": "..." }
 * with the stable codes from docs/DB.md section 8.1 (Tech.md 6.2).
 */

/** Codes that database functions raise as their exception message. */
const DATABASE_CODES = new Set([
  "not_authorized",
  "company_not_found",
  "manager_limit_reached",
  "invalid_input",
  "open_orders_exist",
  "name_mismatch",
]);

const STATUS: Record<string, number> = {
  invalid_input: 400,
  name_mismatch: 400,
  not_authorized: 403,
  wrong_password: 403,
  company_not_found: 404,
  method_not_allowed: 405,
  manager_limit_reached: 409,
  open_orders_exist: 409,
  email_exists: 409,
  weak_password: 422,
  same_password: 422,
  rate_limited: 429,
  ban_failed: 502,
  unexpected: 500,
};

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

export function errorResponse(code: string, extra: Record<string, unknown> = {}): Response {
  return json({ code, ...extra }, STATUS[code] ?? 400);
}

/** Maps a PostgREST error from a database function to a stable code. */
export function databaseErrorCode(error: { code?: string; message?: string }): string {
  if (error.message && DATABASE_CODES.has(error.message)) return error.message;
  // Data exceptions (22xxx) and integrity violations (23xxx) mean bad input.
  if (error.code?.startsWith("22") || error.code?.startsWith("23")) return "invalid_input";
  return "unexpected";
}

/** Maps a Supabase Auth error to a stable code. */
export function authErrorCode(error: { code?: string } | null | undefined): string {
  switch (error?.code) {
    case "email_exists":
    case "user_already_exists":
      return "email_exists";
    case "weak_password":
      return "weak_password";
    case "email_address_invalid":
    case "validation_failed":
      return "invalid_input";
    default:
      return "unexpected";
  }
}

/** The request body as JSON, or undefined when it is not valid JSON. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

/**
 * Runs a handler and turns an uncaught error into { code: "unexpected" }.
 * Only the error is logged, never the request body, so no password is logged.
 */
export async function handle(name: string, run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    console.error(`${name} failed:`, error instanceof Error ? error.message : error);
    return errorResponse("unexpected");
  }
}
