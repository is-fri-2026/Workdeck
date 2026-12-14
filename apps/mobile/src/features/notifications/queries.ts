import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

// RLS returns only the caller's notifications. The embedded order is filtered by RLS too:
// `work_orders` is null when the order is no longer visible to this technician, for example
// after a manager removed them from it. Its current priority and status color the row.
const NOTIFICATION_COLUMNS =
  'id, type, title, body, read_at, created_at, work_order_id, work_orders(id, priority, status)';

/** The latest 50 notifications, newest first. */
export function useNotifications() {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: ['notifications', userId],
    enabled: userId !== '',
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select(NOTIFICATION_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export type AppNotification = NonNullable<ReturnType<typeof useNotifications>['data']>[number];

/** Number of unread notifications, for the bell badge. */
export function useUnreadNotifications() {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: ['unread-notifications', userId],
    enabled: userId !== '',
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null);
      if (error) throw error;
      return count ?? 0;
    },
  });
}
