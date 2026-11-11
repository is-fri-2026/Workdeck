import { decode } from 'base64-arraybuffer';
import { File } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

import { supabase } from '@/lib/supabase';
import { uuidv4 } from '@/lib/uuid';

// Storage helpers for photos and signatures (Tech.md 8.4). Paths are
// `{company_id}/{order_id}/<file>`; the database checks the path in the RPC.

const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.7;

type Bucket = 'order-photos' | 'order-signatures';

/** Resizes to ~1600 px on the longest side as ~70% JPEG, uploads it, and returns the storage path. */
export async function uploadPhoto(args: {
  companyId: string;
  orderId: string;
  uri: string;
  width: number;
  height: number;
}): Promise<string> {
  const { companyId, orderId, uri, width, height } = args;
  const longest = Math.max(width, height);
  const actions =
    longest > MAX_SIDE ? [{ resize: width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE } }] : [];
  const image = await manipulateAsync(uri, actions, {
    compress: JPEG_QUALITY,
    format: SaveFormat.JPEG,
  });

  const body = await new File(image.uri).arrayBuffer();
  const path = `${companyId}/${orderId}/${uuidv4()}.jpg`;
  const { error } = await supabase.storage
    .from('order-photos')
    .upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

/** Decodes the pad's base64 PNG (with or without the data-URL prefix), uploads it, returns the path. */
export async function uploadSignature(args: {
  companyId: string;
  orderId: string;
  dataUrl: string;
}): Promise<string> {
  const base64 = args.dataUrl.replace(/^data:image\/png;base64,/, '');
  const path = `${args.companyId}/${args.orderId}/${uuidv4()}.png`;
  const { error } = await supabase.storage
    .from('order-signatures')
    .upload(path, decode(base64), { contentType: 'image/png', upsert: false });
  if (error) throw error;
  return path;
}

/** Best-effort cleanup: a failed delete must not hide the result of the action that triggered it. */
export async function removeFile(bucket: Bucket, path: string | null | undefined): Promise<void> {
  if (!path) return;
  try {
    await supabase.storage.from(bucket).remove([path]);
  } catch {
    // The row or RPC result is already final; an orphaned file is harmless.
  }
}
