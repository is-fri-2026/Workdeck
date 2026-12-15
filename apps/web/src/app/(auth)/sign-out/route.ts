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

  // Only a known key is passed on, so /login never renders arbitrary text.
  const reason = request.nextUrl.searchParams.get("reason");
  const location = isDenyReason(reason) ? `/login?reason=${reason}` : "/login";

  // A relative Location, so the browser stays on the address it used. Behind
  // Render's proxy, request.url is the server's own address (0.0.0.0:10000),
  // not the public one, so an absolute URL built from it breaks.
  return new NextResponse(null, { status: 303, headers: { Location: location } });
}

export { signOut as GET, signOut as POST };
