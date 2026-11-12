import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

// Frame for the account stack screens: back arrow, title, keyboard and scroll handling.
export function AccountScaffold({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-2 pt-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-12"
          accessibilityLabel="Back"
          onPress={() => router.back()}>
          <Icon as={ArrowLeft} size={24} className="text-navy" />
        </Button>
      </View>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-6 px-6 pb-8 pt-2"
          showsVerticalScrollIndicator={false}>
          <Text role="heading" className="text-2xl font-bold text-navy">
            {title}
          </Text>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
