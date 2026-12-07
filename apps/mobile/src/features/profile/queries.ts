import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

export const myProfileQueryKey = (userId: string) => ['my-profile', userId] as const;

// Specializations for the Profile header, and email, phone and company name for the "My details"
// popup. RLS allows the caller's own profile row and own company.
export function useMyProfileDetails() {
  const { profile } = useAuth();
  const userId = profile?.id ?? '';

  return useQuery({
    queryKey: myProfileQueryKey(userId),
    enabled: userId !== '',
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('email, phone, specializations, companies(name)')
        .eq('id', userId)
        .single();
      if (error) throw error;
      return data;
    },
  });
}
