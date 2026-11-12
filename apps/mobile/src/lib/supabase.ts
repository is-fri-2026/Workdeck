import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from './database.types';
import { LargeSecureStore } from './large-secure-store';

// EXPO_PUBLIC_* values are inlined at build time, so they must be read with
// the full `process.env.NAME` expression (no destructuring).
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in apps/mobile/.env',
  );
}

export const supabaseUrl: string = url;
export const supabasePublishableKey: string = publishableKey;

// Encrypted persisted session (Tech.md 8.2).
export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    storage: new LargeSecureStore(),
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
