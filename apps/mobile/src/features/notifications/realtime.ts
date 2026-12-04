import type { RealtimeChannel } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

// A notification means something changed on an order too (Tech.md 8.3).
const STALE_KEYS = [
  'notifications',
  'unread-notifications',
  'order',
  'dashboard-orders',
  'calendar-orders',
];

/** Live updates while the app is open, over the user's private topic (DB.md 7.1). */
export function useNotificationsRealtime() {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';
  const queryClient = useQueryClient();

  useEffect(() => {
    if (userId === '') return;

    let channel: RealtimeChannel | null = null;
    let unmounted = false;
    let failed = false;

    const refresh = () => {
      for (const key of STALE_KEYS) void queryClient.invalidateQueries({ queryKey: [key] });
    };

    async function subscribe() {
      // Private channels need the user's token before joining (Tech.md 14).
      await supabase.realtime.setAuth();
      if (unmounted) return;

      channel = supabase
        .channel(`user:${userId}:notifications`, { config: { private: true } })
        .on('broadcast', { event: 'notification_created' }, refresh)
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            failed = true;
          } else if (status === 'SUBSCRIBED' && failed) {
            // Events sent while the channel was down are lost, so refetch.
            failed = false;
            refresh();
          }
        });
    }

    void subscribe();

    return () => {
      unmounted = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
