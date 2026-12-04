import { Bell } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Logo } from '@/components/logo';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

type Props = {
  unreadCount: number;
  onBellPress: () => void;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

// Logo, "Workdeck" and the notifications bell, on the navy header of Home and Calendar.
export function BrandBar({ unreadCount, onBellPress }: Props) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <Logo size={40} />
        <Text className="text-lg font-semibold text-white">Workdeck</Text>
      </View>
      <View className="flex-row items-center gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
          }
          className="size-12 items-center justify-center rounded-full active:bg-white/10"
          onPress={onBellPress}>
          <View>
            <Icon as={Bell} size={24} className="text-white" />
            {unreadCount > 0 ? (
              <View className="absolute -right-2 -top-1.5 min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1">
                <Text
                  className="text-[11px] font-semibold leading-[14px] text-white"
                  style={TABULAR}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>
      </View>
    </View>
  );
}
