import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';

// Shared body of the stub screens that later tasks replace.
export function ComingSoon({ title, message }: { title: string; message: string }) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 items-center justify-center gap-2 px-6">
        <Text className="text-2xl font-bold text-navy">{title}</Text>
        <Text className="text-center text-sm text-muted-foreground">{message}</Text>
      </View>
    </SafeAreaView>
  );
}
