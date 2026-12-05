import { Stack } from 'expo-router';

import { useNotificationsRealtime } from '@/features/notifications/realtime';

// Only mounted for a signed-in technician.
export default function MainLayout() {
  useNotificationsRealtime();

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="orders/[id]/index" />
      <Stack.Screen name="orders/[id]/signature" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="account/change-password" />
      <Stack.Screen name="account/change-email" />
      <Stack.Screen name="account/help" />
    </Stack>
  );
}
