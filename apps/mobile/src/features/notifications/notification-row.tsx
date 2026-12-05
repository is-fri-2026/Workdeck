import { ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatRelativeTime } from '@/lib/time';
import { cn } from '@/lib/utils';

import { notificationIcons } from './notification-icons';
import type { AppNotification } from './queries';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

type Props = {
  notification: AppNotification;
  /** Passed in, never read here: the React Compiler would cache a clock read inside the row. */
  now: number;
  onPress: () => void;
};

export function NotificationRow({ notification, now, onPress }: Props) {
  const { type, title, body } = notification;
  const unread = notification.read_at === null;
  const orderAvailable = notification.work_orders !== null;
  const time = formatRelativeTime(notification.created_at, now);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}. ${time}.${unread ? ' Unread.' : ''}`}
      accessibilityHint={orderAvailable ? 'Opens the work order' : 'Order no longer available'}
      className="min-h-12 active:opacity-70"
      onPress={onPress}>
      <Card
        className={cn(
          'flex-row gap-3 rounded-xl p-3',
          unread && 'border-l-4 border-l-primary bg-primary/15',
        )}>
        <View className="size-10 items-center justify-center rounded-lg bg-muted">
          <Icon as={notificationIcons[type]} size={20} className="text-muted-foreground" />
        </View>

        <View className="flex-1 gap-1">
          <View className="flex-row items-start gap-2">
            <Text
              className={cn('flex-1 text-base text-navy', unread ? 'font-semibold' : 'font-normal')}>
              {title}
            </Text>
            <Text className="text-xs text-muted-foreground" style={TABULAR}>
              {time}
            </Text>
          </View>
          <Text className="text-sm text-muted-foreground">{body}</Text>
          {orderAvailable ? null : (
            <Text className="text-xs text-muted-foreground">Order no longer available</Text>
          )}
        </View>

        <View className="w-5 items-center justify-center gap-2">
          {unread ? <View className="size-2.5 rounded-full bg-primary" /> : null}
          {orderAvailable ? (
            <Icon as={ChevronRight} size={20} className="text-subtle-foreground" />
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}
