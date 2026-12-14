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

type Tone = 'default' | 'urgent' | 'unavailable';

// Design 5.9. Gray wins: the order is no longer this technician's, for example after a manager
// removed them from it, so RLS hides it. Red follows the urgent card: an Urgent order that
// still needs work, so not once it is Completed or Cancelled.
function rowTone(order: AppNotification['work_orders']): Tone {
  if (order === null) return 'unavailable';
  return order.priority === 'urgent' && order.status !== 'completed' && order.status !== 'cancelled'
    ? 'urgent'
    : 'default';
}

// Full class strings so Tailwind can see them. cn/twMerge replaces the Card's bg-card and
// border-border. Unread always keeps the 4 dp left border, the bold title and the blue dot.
const toneClasses: Record<
  Tone,
  { card: string; unreadCard: string; tile: string; icon: string; title: string }
> = {
  default: {
    card: '',
    unreadCard: 'border-l-4 border-l-primary bg-primary/15',
    tile: 'bg-muted',
    icon: 'text-muted-foreground',
    title: 'text-navy',
  },
  urgent: {
    card: 'border-priority-urgent-foreground bg-priority-urgent',
    unreadCard: 'border-l-4 border-priority-urgent-foreground bg-priority-urgent',
    tile: 'bg-card',
    icon: 'text-priority-urgent-foreground',
    title: 'text-navy',
  },
  unavailable: {
    card: 'bg-muted',
    unreadCard: 'border-l-4 border-l-subtle-foreground bg-muted',
    tile: 'bg-card',
    icon: 'text-muted-foreground',
    title: 'text-muted-foreground',
  },
};

type Props = {
  notification: AppNotification;
  /** Passed in, never read here: the React Compiler would cache a clock read inside the row. */
  now: number;
  onPress: () => void;
};

export function NotificationRow({ notification, now, onPress }: Props) {
  const { type, title, body } = notification;
  const unread = notification.read_at === null;
  const tone = rowTone(notification.work_orders);
  const orderAvailable = tone !== 'unavailable';
  const classes = toneClasses[tone];
  const time = formatRelativeTime(notification.created_at, now);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}. ${time}.${tone === 'urgent' ? ' Urgent order.' : ''}${unread ? ' Unread.' : ''}`}
      accessibilityHint={orderAvailable ? 'Opens the work order' : 'Order no longer available'}
      className="min-h-12 active:opacity-70"
      onPress={onPress}>
      <Card
        className={cn('flex-row gap-3 rounded-xl p-3', unread ? classes.unreadCard : classes.card)}>
        <View className={cn('size-10 items-center justify-center rounded-lg', classes.tile)}>
          <Icon as={notificationIcons[type]} size={20} className={classes.icon} />
        </View>

        <View className="flex-1 gap-1">
          <View className="flex-row items-start gap-2">
            <Text
              className={cn(
                'flex-1 text-base',
                classes.title,
                unread ? 'font-semibold' : 'font-normal',
              )}>
              {title}
            </Text>
            <Text className="text-xs text-muted-foreground" style={TABULAR}>
              {time}
            </Text>
          </View>
          <Text className="text-sm text-muted-foreground">{body}</Text>
          {orderAvailable ? null : (
            <Text className="text-xs font-semibold text-muted-foreground">
              Order no longer available
            </Text>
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
