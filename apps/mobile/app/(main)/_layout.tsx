import { Stack } from 'expo-router';

export default function MainLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="orders/[id]/index" />
      <Stack.Screen name="orders/[id]/signature" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}
