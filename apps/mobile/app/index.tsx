import { Redirect } from 'expo-router';

import { useAuth } from '@/features/auth/auth-provider';

// "/" has no screen of its own: send the user where the session gate says.
export default function Index() {
  const { route } = useAuth();
  if (route === 'main') return <Redirect href="/home" />;
  if (route === 'change-password') return <Redirect href="/change-password" />;
  return <Redirect href="/sign-in" />;
}
