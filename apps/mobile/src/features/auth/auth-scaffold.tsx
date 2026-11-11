import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Text } from '@/components/ui/text';

// Shared frame for Sign-in and Change-password: safe area, keyboard handling,
// "Workdeck" wordmark (text only, D-6) and an optional footer line.
export function AuthScaffold({
  children,
  footer,
  tagline,
}: {
  children: ReactNode;
  footer?: string;
  tagline?: string;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="flex-grow px-6 py-8"
          showsVerticalScrollIndicator={false}>
          <View className="flex-1 justify-center gap-8">
            <View className="items-center gap-1">
              <View className="flex-row items-center gap-3">
                <Logo size={56} />
                <Text className="text-[32px] font-bold leading-10 text-navy">Workdeck</Text>
              </View>
              {tagline ? (
                <Text className="text-xs text-muted-foreground">{tagline}</Text>
              ) : null}
            </View>
            {children}
          </View>
          {footer ? (
            <Text className="mt-8 text-center text-xs text-subtle-foreground">{footer}</Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
