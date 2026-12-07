import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';
import { dayKey, dayRange, monthRange, weekRange } from '@/lib/time';

import {
  buildWeeklyBars,
  currentWeekStart,
  monthWeekStarts,
  weeksToRequest,
} from './statistics-logic';

export type Period = 'today' | 'week' | 'month';

function rangeFor(period: Period, now: Date) {
  switch (period) {
    case 'today':
      return dayRange(now);
    case 'week':
      return weekRange(now);
    case 'month':
      return monthRange(now);
  }
}

/** My completed orders, work seconds and average for the current Ljubljana period (TEC-13). */
export function useMyStatistics(period: Period) {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';
  const now = new Date();

  return useQuery({
    queryKey: ['statistics', userId, period, dayKey(now)],
    enabled: userId !== '',
    queryFn: async () => {
      const { from, to } = rangeFor(period, new Date());
      const { data, error } = await supabase.rpc('get_my_statistics', {
        p_from: from,
        p_to: to,
      });
      if (error) throw error;
      const row = data[0];
      return {
        completedOrders: row?.completed_orders ?? 0,
        workSeconds: row?.work_seconds ?? 0,
        averageWorkSeconds: row?.average_work_seconds ?? null,
      };
    },
  });
}

/** Bars for the Monday–Sunday weeks that touch the current month. Independent of the period. */
export function useWeeklyCompleted() {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';
  const now = new Date();
  const monthKey = dayKey(now).slice(0, 7);
  const currentWeek = currentWeekStart(now);

  return useQuery({
    queryKey: ['statistics-weekly', userId, monthKey, currentWeek],
    enabled: userId !== '',
    queryFn: async () => {
      const at = new Date();
      const { data, error } = await supabase.rpc('get_my_weekly_completed', {
        p_weeks: weeksToRequest(at),
      });
      if (error) throw error;
      return buildWeeklyBars(monthWeekStarts(at), data, currentWeekStart(at));
    },
  });
}
