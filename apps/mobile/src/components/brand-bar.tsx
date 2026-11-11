import { Bell } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Logo } from '@/components/logo';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

type Props = {
  hasUnread: boolean;
  onBellPress: () => void;
};

// Logo, "Workdeck" and the notifications bell, on the navy header of Home and Calendar.
export function BrandBar({ hasUnread, onBellPress }: Props) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <Logo size={40} />
        <Text className="text-lg font-semibold text-white">Workdeck</Text>
      </View>
      <View className="flex-row items-center gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasUnread ? 'Notifications, you have unread notifications' : 'Notifications'}
          className="size-12 items-center justify-center rounded-full active:bg-white/10"
          onPress={onBellPress}>
          <View>
            <Icon as={Bell} size={24} className="text-white" />
            {hasUnread ? (
              <View className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border border-navy bg-destructive" />
            ) : null}
          </View>
        </Pressable>
      </View>
    </View>
  );
}
