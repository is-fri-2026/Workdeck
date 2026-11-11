// Hermes Intl polyfills for @date-fns/tz: must stay the first imports, in this order (Tech.md 11).
import '@formatjs/intl-getcanonicallocales/polyfill.js';
import '@formatjs/intl-locale/polyfill.js';
import '@formatjs/intl-pluralrules/polyfill.js';
import '@formatjs/intl-numberformat/polyfill.js';
import '@formatjs/intl-numberformat/locale-data/en.js';
import '@formatjs/intl-datetimeformat/polyfill.js';
import '@formatjs/intl-datetimeformat/locale-data/en.js';
import '@formatjs/intl-datetimeformat/add-golden-tz.js';

import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AuthProvider, useAuth } from '@/features/auth/auth-provider';
import { OfflineScreen } from '@/features/connection/offline-screen';
import { queryClient } from '@/lib/query-client';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <Gate />
          <OfflineScreen />
          <PortalHost />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Gate() {
  const { status, route, refetchProfile, signOut } = useAuth();

  if (status === 'restoring') return null; // splash screen is still showing

  if (status === 'loading-profile') {
    return (
      <View className="flex-1 items-center justify-center gap-6 bg-background">
        <Logo size={72} />
        <ActivityIndicator color="#2563EB" />
      </View>
    );
  }

  if (status === 'profile-error') {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
        <Text className="text-center text-base text-navy">We couldn&apos;t load your account.</Text>
        <Button className="h-12 rounded-lg px-8" onPress={() => void refetchProfile()}>
          <Text className="text-base font-semibold">Try again</Text>
        </Button>
        <Button variant="ghost" className="h-12 rounded-lg" onPress={() => void signOut()}>
          <Text className="text-sm font-medium text-muted-foreground">Sign out</Text>
        </Button>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={route === 'sign-in'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={route === 'change-password'}>
        <Stack.Screen name="change-password" />
      </Stack.Protected>
      <Stack.Protected guard={route === 'main'}>
        <Stack.Screen name="(main)" />
      </Stack.Protected>
    </Stack>
  );
}
