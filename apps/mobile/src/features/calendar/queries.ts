import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { ORDER_COLUMNS } from '@/features/orders/queries';
import { supabase } from '@/lib/supabase';
import { dayKey, monthRange, weekRange } from '@/lib/time';

import { dayKeyToDate, monthAnchor, type DayKey } from './calendar-logic';

// Same rows as Home (all my orders except Cancelled), plus the planned duration.
const CALENDAR_COLUMNS = `${ORDER_COLUMNS}, estimated_minutes` as const;

/** My non-cancelled orders that start in the Ljubljana week beginning `weekStart` (a Monday). */
export function useWeekOrders(weekStart: DayKey) {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: ['calendar-orders', userId, 'week', weekStart],
    enabled: userId !== '',
    queryFn: async () => {
      const { from, to } = weekRange(dayKeyToDate(weekStart));
      const { data, error } = await supabase
        .from('work_orders')
        .select(CALENDAR_COLUMNS)
        .eq('order_technicians.technician_id', userId)
        .gte('scheduled_start', from)
        .lt('scheduled_start', to)
        .neq('status', 'cancelled')
        .order('scheduled_start', { ascending: true })
        // Equal start times keep the same order on every refetch.
        .order('id', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export type CalendarOrder = NonNullable<ReturnType<typeof useWeekOrders>['data']>[number];

/** Days of a month that have at least one of my non-cancelled orders (the picker's dots). */
export function useMonthOrderDays(year: number, monthIndex: number, enabled: boolean) {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';
  const month = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  return useQuery({
    queryKey: ['calendar-orders', userId, 'month', month],
    enabled: enabled && userId !== '',
    queryFn: async () => {
      const { from, to } = monthRange(monthAnchor(year, monthIndex));
      const { data, error } = await supabase
        .from('work_orders')
        .select('scheduled_start, order_technicians!inner(technician_id)')
        .eq('order_technicians.technician_id', userId)
        .gte('scheduled_start', from)
        .lt('scheduled_start', to)
        .neq('status', 'cancelled');
      if (error) throw error;
      return [...new Set(data.map((row) => dayKey(row.scheduled_start)))];
    },
  });
}
