import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { signOutReasonMessage, type SignOutReason } from '@/lib/errors';
import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';

import { resolveGate, type GateProfile, type GateResult } from './gate';

type AuthStatus = 'restoring' | 'loading-profile' | 'profile-error' | 'ready';

type AuthContextValue = {
  status: AuthStatus;
  route: GateResult['route'];
  profile: GateProfile | null;
  // Message left behind by a gate sign-out, shown on Sign-in.
  authMessage: string | null;
  clearAuthMessage: () => void;
  signOut: (reason?: SignOutReason) => Promise<void>;
  refetchProfile: () => Promise<unknown>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const profileQueryKey = (userId: string) => ['profile', userId] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [restored, setRestored] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const signingOut = useRef(false);

  useEffect(() => {
    // getSession reads local storage; no network call.
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => {
        setRestored(true);
        SplashScreen.hideAsync().catch(() => {});
      });

    // No awaited Supabase calls inside this callback (deadlock risk).
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'SIGNED_OUT') queryClient.clear();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  const profileQuery = useQuery({
    queryKey: profileQueryKey(userId ?? 'none'),
    enabled: userId !== null,
    queryFn: async (): Promise<GateProfile | null> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, role, full_name, must_change_password, deactivated_at')
        .eq('id', userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { refetch } = profileQuery;
  const profile = profileQuery.data ?? null;
  const profileSettled = userId !== null && profileQuery.isSuccess;
  const gate = resolveGate(userId !== null, profileSettled ? profile : null);

  const signOut = useCallback(async (reason?: SignOutReason) => {
    if (signingOut.current) return;
    signingOut.current = true;
    setAuthMessage(reason ? signOutReasonMessage(reason) : null);
    try {
      await supabase.auth.signOut();
    } finally {
      queryClient.clear();
      signingOut.current = false;
    }
  }, []);

  // Gate-triggered sign-out (no profile, deactivated, or not a technician).
  const gateReason = profileSettled ? gate.signOutReason : undefined;
  useEffect(() => {
    if (gateReason) void signOut(gateReason);
  }, [gateReason, signOut]);

  let status: AuthStatus;
  if (!restored) status = 'restoring';
  else if (userId === null) status = 'ready';
  else if (profileQuery.isError) status = 'profile-error';
  else if (!profileSettled || gateReason) status = 'loading-profile';
  else status = 'ready';

  const route = gate.route;
  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      route,
      profile,
      authMessage,
      clearAuthMessage: () => setAuthMessage(null),
      signOut,
      refetchProfile: () => refetch(),
    }),
    [status, route, profile, authMessage, signOut, refetch],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
