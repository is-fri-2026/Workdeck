import { Building2, ChevronDown, ChevronRight, Clock, MapPin } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import {
  NeedsResponseBadge,
  PriorityBadge,
  StatusBadge,
  urgentCardClass,
} from '@/features/orders/order-badges';
import { OrderCardActions } from '@/features/orders/order-card-actions';
import { formatDuration, formatTimeRange } from '@/lib/time';
import { cn } from '@/lib/utils';

import type { CalendarOrder } from './queries';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

type Props = {
  order: CalendarOrder;
  expanded: boolean;
  onToggle: () => void;
  onShowRoute: () => void;
  onOpenDetails: () => void;
};

// One entry on the day timeline (task 004, decisions 6–8). Tapping expands it like Home.
export function CalendarOrderCard({ order, expanded, onToggle, onShowRoute, onOpenDetails }: Props) {
  const needsResponse = order.order_technicians[0]?.confirmation === 'pending';
  const duration =
    order.estimated_minutes != null ? formatDuration(order.estimated_minutes * 60) : null;

  return (
    <Card className={cn('gap-3 rounded-xl p-3', urgentCardClass(order.priority, order.status))}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${order.job_title}, ${order.client_name}, ${formatTimeRange(order.scheduled_start, order.scheduled_end)}`}
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? 'Hides the actions' : 'Shows the actions'}
        className="min-h-12 flex-row items-center gap-2 active:opacity-70"
        onPress={onToggle}>
        <View className="flex-1 gap-1.5">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1 flex-row flex-wrap gap-1.5">
              <StatusBadge status={order.status} />
              <PriorityBadge priority={order.priority} />
              {needsResponse ? <NeedsResponseBadge /> : null}
            </View>
            {duration ? (
              <View className="flex-row items-center gap-1 pt-0.5">
                <Icon as={Clock} size={14} className="text-muted-foreground" />
                <Text className="text-xs text-muted-foreground" style={TABULAR}>
                  {duration}
                </Text>
              </View>
            ) : null}
          </View>

          <Text className="text-base font-bold text-navy" numberOfLines={2}>
            {order.job_title}
          </Text>

          <View className="flex-row items-center gap-1.5">
            <Icon as={Building2} size={14} className="text-muted-foreground" />
            <Text className="flex-1 text-sm text-muted-foreground" numberOfLines={1}>
              {order.client_name}
            </Text>
          </View>

          <View className="flex-row items-center gap-1.5">
            <Icon as={MapPin} size={14} className="text-muted-foreground" />
            <Text className="flex-1 text-xs text-muted-foreground" numberOfLines={1}>
              {order.client_address}
            </Text>
          </View>
        </View>

        <Icon
          as={expanded ? ChevronDown : ChevronRight}
          size={20}
          className="text-muted-foreground"
        />
      </Pressable>

      {expanded ? (
        <OrderCardActions
          status={order.status}
          onShowRoute={onShowRoute}
          onOpenDetails={onOpenDetails}
          stacked
        />
      ) : null}
    </Card>
  );
}
