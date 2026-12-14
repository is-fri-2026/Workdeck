import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

// Frame for the account stack screens: back arrow, title, keyboard and scroll handling (the
// focused field stays above the keyboard, F32).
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
      <KeyboardAwareScroll className="flex-1" contentContainerClassName="gap-6 px-6 pb-8 pt-2">
        <Text role="heading" className="text-2xl font-bold text-navy">
          {title}
        </Text>
        {children}
      </KeyboardAwareScroll>
    </SafeAreaView>
  );
}
