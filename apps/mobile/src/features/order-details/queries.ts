import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

// RLS limits work_orders to my assignments and order_technicians to my own row (DB 4.1).
const DETAIL_COLUMNS =
  '*, order_technicians!inner(*), order_checklist_items(*), order_photos(*), order_signatures(*)';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const orderKey = (code: string) => ['order', code] as const;

/** Order by code (the route param Home passes); falls back to the id when an order has no code. */
export function useOrderDetails(code: string) {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: [...orderKey(code), userId],
    enabled: userId !== '' && code !== '',
    // Colleagues share the checklist and photos, so poll while the order is running (Tech.md 8.3).
    refetchInterval: (query) => (query.state.data?.status === 'in_progress' ? 30_000 : false),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('work_orders')
        .select(DETAIL_COLUMNS)
        .eq(UUID_RE.test(code) ? 'id' : 'order_code', code)
        .eq('order_technicians.technician_id', userId)
        .order('position', { referencedTable: 'order_checklist_items', ascending: true })
        .order('slot', { referencedTable: 'order_photos', ascending: true })
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type OrderDetails = NonNullable<ReturnType<typeof useOrderDetails>['data']>;

/** Names of the other technicians on the order (`get_order_team`). */
export function useOrderTeam(orderId: string | undefined) {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: ['order', 'team', orderId],
    enabled: !!orderId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_order_team', { p_order_id: orderId! });
      if (error) throw error;
      return data.filter((m) => m.technician_id !== userId);
    },
  });
}

/** My breaks linked to this order, for the timer. */
export function useMyBreaks(orderId: string | undefined, polling: boolean) {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: ['order', 'breaks', orderId, userId],
    enabled: !!orderId && userId !== '',
    refetchInterval: polling ? 30_000 : false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('technician_breaks')
        .select('id, started_at, ended_at')
        .eq('work_order_id', orderId!)
        .eq('technician_id', userId)
        .order('started_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

/** Signed URLs (1 h) for the order's photos and signature. Keyed by path, so they survive refetches. */
export function useSignedUrls(bucket: 'order-photos' | 'order-signatures', paths: string[]) {
  const key = paths.join('|');
  return useQuery({
    queryKey: ['order', 'media', bucket, key],
    enabled: paths.length > 0,
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, 3600);
      if (error) throw error;
      const urls: Record<string, string> = {};
      for (const row of data) {
        if (row.path && row.signedUrl) urls[row.path] = row.signedUrl;
      }
      return urls;
    },
  });
}
