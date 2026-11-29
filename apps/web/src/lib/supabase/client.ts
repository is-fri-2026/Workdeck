import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

/**
 * The Supabase client for Client Components (Tech.md 7.2). It reads the session
 * from the cookies that src/proxy.ts keeps fresh. The background token refresh
 * is off, so the proxy stays the one place that refreshes tokens; an expired
 * token is only renewed when the client needs it, such as Realtime rejoining.
 * In the browser this returns one shared instance.
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false } },
  );
}
