import { useMutation, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

/**
 * `mutate(ids)` marks those notifications read, `mutate(null)` marks all of them.
 * No optimistic update: the database decides (Tech.md 8.3).
 */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: string[] | null) => {
      const { error } = await supabase.rpc('mark_notifications_read', {
        p_notification_ids: ids ?? undefined,
      });
      if (error) throw error;
    },
    retry: false,
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['unread-notifications'] }),
      ]);
    },
  });
}
