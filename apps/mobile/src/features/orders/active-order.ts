import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

export type ActiveOrder = { id: string; orderCode: string | null; onBreak: boolean };

/**
 * The order I'm working on or on a break from, or null (A-76). The database allows only one
 * running clock per technician, so there is at most one. RLS limits the rows to my own.
 */
export function useActiveOrder() {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: ['active-order', userId],
    enabled: userId !== '',
    queryFn: async (): Promise<ActiveOrder | null> => {
      const { data, error } = await supabase
        .from('order_technicians')
        .select('work_state, work_orders!inner(id, order_code)')
        .eq('technician_id', userId)
        .in('work_state', ['working', 'on_break'])
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        id: data.work_orders.id,
        orderCode: data.work_orders.order_code,
        onBreak: data.work_state === 'on_break',
      };
    },
  });
}
