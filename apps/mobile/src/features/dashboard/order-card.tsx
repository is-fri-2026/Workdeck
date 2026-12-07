import { CalendarDays, ChevronDown, ChevronRight, MapPin } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { clientInitials } from '@/features/dashboard/dashboard-logic';
import { CategoryGlyph, ClientInitialsTile } from '@/features/orders/category-icon';
import {
  NeedsResponseBadge,
  PriorityBadge,
  StatusBadge,
  urgentCardClass,
} from '@/features/orders/order-badges';
import { OrderCardActions } from '@/features/orders/order-card-actions';
import type { TodayOrder } from '@/features/orders/queries';
import { formatTimeRange } from '@/lib/time';
import { cn } from '@/lib/utils';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

type Props = {
  order: TodayOrder;
  expanded: boolean;
  onToggle: () => void;
  onShowRoute: () => void;
  onOpenDetails: () => void;
};

export function OrderCard({ order, expanded, onToggle, onShowRoute, onOpenDetails }: Props) {
  const needsResponse = order.order_technicians[0]?.confirmation === 'pending';

  return (
    <Card className={cn('gap-3 rounded-xl p-3', urgentCardClass(order.priority, order.status))}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${order.order_code ?? 'Work order'}, ${order.client_name}`}
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? 'Hides the actions' : 'Shows the actions'}
        className="min-h-12 gap-3 active:opacity-70"
        onPress={onToggle}>
        <View className="flex-row items-start gap-3">
          <ClientInitialsTile
            category={order.category}
            initials={clientInitials(order.client_name)}
          />
          <View className="flex-1 gap-1">
            <Text className="text-base font-semibold text-navy" numberOfLines={1}>
              {order.client_name}
            </Text>
            <View className="flex-row items-center gap-1">
              <Icon as={MapPin} size={14} className="text-muted-foreground" />
              <Text className="flex-1 text-xs text-muted-foreground" numberOfLines={1}>
                {order.client_address}
              </Text>
            </View>
            <View className="mt-1 flex-row flex-wrap gap-1.5">
              <StatusBadge status={order.status} />
              <PriorityBadge priority={order.priority} />
              {needsResponse ? <NeedsResponseBadge /> : null}
            </View>
          </View>
          <Icon
            as={expanded ? ChevronDown : ChevronRight}
            size={20}
            className="mt-3 text-muted-foreground"
          />
        </View>

        <View className="gap-1">
          <View className="flex-row items-center gap-2">
            <CategoryGlyph category={order.category} />
            <Text className="flex-1 text-sm font-bold text-navy" numberOfLines={1}>
              {order.job_title}
            </Text>
          </View>
          {order.description ? (
            <Text className="text-sm text-muted-foreground" numberOfLines={1}>
              {order.description}
            </Text>
          ) : null}
          <View className="flex-row items-center gap-2">
            <Icon as={CalendarDays} size={14} className="text-muted-foreground" />
            <Text className="text-xs text-muted-foreground" style={TABULAR}>
              {formatTimeRange(order.scheduled_start, order.scheduled_end)}
            </Text>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <OrderCardActions
          status={order.status}
          onShowRoute={onShowRoute}
          onOpenDetails={onOpenDetails}
        />
      ) : null}
    </Card>
  );
}
