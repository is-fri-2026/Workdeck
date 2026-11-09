import { NextResponse, type NextRequest } from "next/server";
import { isDenyReason } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

/**
 * Signs the caller out and returns them to /login. This is a Route Handler
 * because Server Components cannot clear cookies.
 *
 * - POST: the Sign out button.
 * - GET: the forced sign-out from requireRole(), with `?reason=<key>`.
 */
async function signOut(request: NextRequest) {
  const supabase = await createClient();
  // "local" ends only this browser's session. The default, "global", would
  // also end a technician's session in the Android app.
  await supabase.auth.signOut({ scope: "local" });

  const url = new URL("/login", request.url);
  // Only a known key is passed on, so /login never renders arbitrary text.
  const reason = request.nextUrl.searchParams.get("reason");
  if (isDenyReason(reason)) url.searchParams.set("reason", reason);

  return NextResponse.redirect(url, 303);
}

export { signOut as GET, signOut as POST };
