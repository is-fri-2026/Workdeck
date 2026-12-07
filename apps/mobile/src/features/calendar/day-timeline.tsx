import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { formatTime } from '@/lib/time';

import { CalendarOrderCard } from './calendar-order-card';
import type { CalendarOrder } from './queries';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

type Props = {
  orders: CalendarOrder[]; // one day, sorted by start
  expandedId: string | null;
  onToggle: (id: string) => void;
  onShowRoute: (order: CalendarOrder) => void;
  onOpenDetails: (order: CalendarOrder) => void;
};

// Start and end times, a rail with a dot, and the card (prototype layout, Design 2.1 colors).
export function DayTimeline({ orders, expandedId, onToggle, onShowRoute, onOpenDetails }: Props) {
  return (
    <View>
      {orders.map((order, index) => (
        <View key={order.id} className="flex-row gap-3">
          {/* The card's accessibility label already reads the time range. */}
          <View className="w-12 items-end pt-3" importantForAccessibility="no-hide-descendants">
            <Text className="text-sm font-bold text-navy" style={TABULAR}>
              {formatTime(order.scheduled_start)}
            </Text>
            <Text className="text-xs text-muted-foreground" style={TABULAR}>
              {formatTime(order.scheduled_end)}
            </Text>
          </View>

          <View className="w-3 items-center" importantForAccessibility="no-hide-descendants">
            <View className={cn('h-4 w-px', index === 0 ? 'bg-transparent' : 'bg-input')} />
            <View className="size-2.5 rounded-full bg-primary" />
            <View
              className={cn(
                'w-px flex-1',
                index === orders.length - 1 ? 'bg-transparent' : 'bg-input',
              )}
            />
          </View>

          <View className="flex-1 pb-3">
            <CalendarOrderCard
              order={order}
              expanded={order.id === expandedId}
              onToggle={() => onToggle(order.id)}
              onShowRoute={() => onShowRoute(order)}
              onOpenDetails={() => onOpenDetails(order)}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
