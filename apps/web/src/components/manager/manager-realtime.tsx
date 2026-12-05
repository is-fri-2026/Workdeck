"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** One database function can send several events, so refreshes wait for a quiet second (Tech.md 7.4). */
const REFRESH_DELAY_MS = 1_000;

/**
 * Live updates for every manager page (Tech.md 7.4, DB.md 7.1). It joins the
 * private channel `company:{id}:orders` and refreshes the page on
 * `order_changed`, and after a reconnect, when events may have been missed. The
 * payload only carries IDs, so the page reloads its data through RLS.
 */
export function ManagerRealtime({ companyId }: { companyId: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    let joinedBefore = false;

    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), REFRESH_DELAY_MS);
    };

    async function subscribe() {
      // Private channels authorize with the user's token, set before joining (Tech.md 15.2).
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase
        .channel(`company:${companyId}:orders`, { config: { private: true } })
        .on("broadcast", { event: "order_changed" }, refresh)
        .subscribe((status) => {
          if (status !== "SUBSCRIBED") return;
          if (joinedBefore) refresh();
          joinedBefore = true;
        });
    }

    void subscribe();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [companyId, router]);

  return null;
}
