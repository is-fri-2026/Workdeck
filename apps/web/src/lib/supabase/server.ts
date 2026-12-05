import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";

/**
 * A Supabase client for one request, used by Server Components, Server
 * Actions, and Route Handlers. It carries the caller's session from cookies,
 * so every read goes through RLS. Create a new one per request (Tech.md 7.2).
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Components cannot write cookies. src/proxy.ts refreshes
            // the session on every request, so this is safe to ignore.
          }
        },
      },
    },
  );
}
