import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';
import { dayKey, dayRange } from '@/lib/time';

// RLS already limits work_orders to my assignments and order_technicians to my own row.
// Also used by the Calendar tab (task 004).
export const ORDER_COLUMNS =
  'id, order_code, client_name, client_address, job_title, description, status, priority, category, scheduled_start, scheduled_end, order_technicians!inner(confirmation, work_state)';

export function useTodayOrders() {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';
  const now = new Date();
  const today = dayKey(now);

  return useQuery({
    queryKey: ['dashboard-orders', userId, today],
    enabled: userId !== '',
    queryFn: async () => {
      const { from, to } = dayRange(now);
      const { data, error } = await supabase
        .from('work_orders')
        .select(ORDER_COLUMNS)
        .eq('order_technicians.technician_id', userId)
        .gte('scheduled_start', from)
        .lt('scheduled_start', to)
        .neq('status', 'cancelled')
        .order('scheduled_start', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export type TodayOrder = NonNullable<ReturnType<typeof useTodayOrders>['data']>[number];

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
