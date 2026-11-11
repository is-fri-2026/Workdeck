import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

// Stub: the notification list (TEC-16) is a later task.
export default function NotificationsStub() {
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
      <View className="flex-1 items-center justify-center gap-2 px-6">
        <Text className="text-2xl font-bold text-navy">Notifications</Text>
        <Text className="text-center text-sm text-muted-foreground">
          Notifications are coming soon
        </Text>
      </View>
    </SafeAreaView>
  );
}
