import { NextResponse, type NextRequest } from "next/server";
import { resolveWebAccess } from "@/lib/access";
import {
  ACCESS_DENIED_MESSAGES,
  SIGN_IN_FAILED,
  signInErrorMessage,
} from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { signInSchema, type SignInResult } from "../login/schema";

/**
 * Signs in with email and password. The server client sets the auth cookies
 * (Tech.md 7.3). On success it returns the account's home and the form
 * navigates there after the sign-in loader. Otherwise it returns the message to
 * show, and leaves no session behind.
 *
 * This is a Route Handler, not a Server Action, on purpose. A Server Action
 * that sets a cookie makes Next.js re-render /login, and /login redirects a
 * signed-in visitor at once, which would remove the loader before it shows.
 * A Server Action also checks the request origin on its own, so this does too.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return reply({ ok: false, error: SIGN_IN_FAILED }, 403);

  const parsed = signInSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ ok: false, error: SIGN_IN_FAILED }, 400);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return reply({ ok: false, error: signInErrorMessage(error.code) }, 401);

  // The caller's own row, through RLS (profiles_select).
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, must_change_password, deactivated_at")
    .eq("id", data.user.id)
    .maybeSingle();

  const access = profileError ? null : resolveWebAccess(profile);
  if (!access?.allow) {
    // "local" keeps a technician's Android session alive (see sign-out/route.ts).
    await supabase.auth.signOut({ scope: "local" });
    return reply(
      { ok: false, error: access ? ACCESS_DENIED_MESSAGES[access.reason] : SIGN_IN_FAILED },
      401,
    );
  }

  return reply({ ok: true, home: access.home }, 200);
}

function reply(body: SignInResult, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** A browser always sends Origin on a POST. It must match the host that was asked. */
function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
