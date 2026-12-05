import { useMutation, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { removeFile, uploadPhoto, uploadSignature } from './upload';

// Every write calls an RPC with `retry: false`, then invalidates the order, Home's list, the
// Calendar's lists and the active-order shortcut (A-76). There are no optimistic updates: the
// database decides (Tech.md 8.3).

function useOrderMutation<TVars, TData>(mutationFn: (vars: TVars) => Promise<TData>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    retry: false,
    // Runs on success and on error, so an `invalid_order_state` also refetches the new state.
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['order'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['calendar-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['active-order'] }),
      ]);
    },
  });
}

async function call<T>(promise: PromiseLike<{ data: T; error: Error | null }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

export function useAcceptOrder() {
  return useOrderMutation((v: { orderId: string }) =>
    call(supabase.rpc('accept_order', { p_order_id: v.orderId })),
  );
}

export function useRequestDecline() {
  return useOrderMutation((v: { orderId: string; reason: string }) =>
    call(supabase.rpc('request_decline', { p_order_id: v.orderId, p_reason: v.reason })),
  );
}

export function useStartWork() {
  return useOrderMutation((v: { orderId: string }) =>
    call(supabase.rpc('start_work', { p_order_id: v.orderId })),
  );
}

export function useFinishWork() {
  return useOrderMutation((v: { orderId: string }) =>
    call(supabase.rpc('finish_work', { p_order_id: v.orderId })),
  );
}

export function useStartBreak() {
  return useOrderMutation((_v: void) => call(supabase.rpc('start_break')));
}

export function useEndBreak() {
  return useOrderMutation((_v: void) => call(supabase.rpc('end_break')));
}

export function useSetChecklistItem() {
  return useOrderMutation((v: { itemId: string; done: boolean }) =>
    call(supabase.rpc('set_checklist_item', { p_item_id: v.itemId, p_done: v.done })),
  );
}

export function useSetMyComment() {
  return useOrderMutation((v: { orderId: string; comment: string }) =>
    call(supabase.rpc('set_my_comment', { p_order_id: v.orderId, p_comment: v.comment })),
  );
}

/** Resize + upload, then `add_order_photo`. On `photo_limit_reached` / `invalid_input` the upload is removed. */
export function useAddPhoto() {
  return useOrderMutation(
    async (v: {
      companyId: string;
      orderId: string;
      uri: string;
      width: number;
      height: number;
    }) => {
      const path = await uploadPhoto(v);
      try {
        return await call(
          supabase.rpc('add_order_photo', { p_order_id: v.orderId, p_storage_path: path }),
        );
      } catch (error) {
        await removeFile('order-photos', path);
        throw error;
      }
    },
  );
}

/** Deletes the row, then the file the function returns. */
export function useRemovePhoto() {
  return useOrderMutation(async (v: { photoId: string }) => {
    const path = await call(supabase.rpc('remove_order_photo', { p_photo_id: v.photoId }));
    await removeFile('order-photos', path);
  });
}

/** Upload the PNG, record it, then remove the previous file. A failed record removes the new upload. */
export function useRecordSignature() {
  return useOrderMutation(
    async (v: { companyId: string; orderId: string; dataUrl: string; signerName: string }) => {
      const path = await uploadSignature(v);
      try {
        const previous = await call(
          supabase.rpc('record_signature', {
            p_order_id: v.orderId,
            p_storage_path: path,
            p_signer_name: v.signerName,
          }),
        );
        await removeFile('order-signatures', previous);
      } catch (error) {
        await removeFile('order-signatures', path);
        throw error;
      }
    },
  );
}

export function useRecordNoSignature() {
  return useOrderMutation(async (v: { orderId: string; reason: string }) => {
    const previous = await call(
      supabase.rpc('record_no_signature', { p_order_id: v.orderId, p_reason: v.reason }),
    );
    await removeFile('order-signatures', previous);
  });
}
