import { Building2, CalendarDays, MapPin, Phone, Users } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { CategoryBadge } from '@/features/orders/category-icon';
import { PriorityBadge } from '@/features/orders/order-badges';
import type { Database } from '@/lib/database.types';
import { errorMessages } from '@/lib/errors';
import { useOpenUrl } from '@/lib/open-url';
import { formatDuration, formatLongDate, formatTime, formatTimeRange } from '@/lib/time';

type Order = Pick<
  Database['public']['Tables']['work_orders']['Row'],
  | 'job_title'
  | 'client_name'
  | 'client_address'
  | 'contact_number'
  | 'scheduled_start'
  | 'scheduled_end'
  | 'priority'
  | 'category'
  | 'description'
>;

type Props = {
  order: Order;
  teammates: string[];
  /** `pre_accept` shows TEC-2 / A-8 / TEC-18 fields only (no description or category). */
  mode: 'full' | 'pre_accept';
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

// Non-breaking spaces, so a time range or a duration never wraps in the middle ("2 / h 15 min").
const keepTogether = (text: string) => text.replace(/ /g, ' ');

export function OrderInfoCard({ order, teammates, mode }: Props) {
  const full = mode === 'full';
  const dial = useOpenUrl();
  const durationSeconds =
    (new Date(order.scheduled_end).getTime() - new Date(order.scheduled_start).getTime()) / 1000;
  const when = full
    ? `${formatLongDate(order.scheduled_start)} · ${keepTogether(formatTimeRange(order.scheduled_start, order.scheduled_end))} · ${keepTogether(formatDuration(durationSeconds))}`
    : `${formatLongDate(order.scheduled_start)} · ${formatTime(order.scheduled_start)} · ${keepTogether(formatDuration(durationSeconds))}`;

  return (
    <Card className="gap-3 rounded-xl p-4">
      <Text role="heading" aria-level={2} className="text-lg font-bold text-navy">
        {order.job_title}
      </Text>

      <View className="gap-2">
        <View className="flex-row items-center gap-2">
          <Icon as={Building2} size={16} className="text-muted-foreground" />
          <Text className="flex-1 text-sm text-navy">{order.client_name}</Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Icon as={MapPin} size={16} className="text-muted-foreground" />
          <Text className="flex-1 text-sm text-navy">{order.client_address}</Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Icon as={CalendarDays} size={16} className="text-muted-foreground" />
          <Text className="flex-1 text-sm text-navy" style={TABULAR}>
            {when}
          </Text>
        </View>
        {teammates.length > 0 ? (
          <View className="flex-row items-center gap-2">
            <Icon as={Users} size={16} className="text-muted-foreground" />
            <Text className="flex-1 text-sm text-navy">With: {teammates.join(', ')}</Text>
          </View>
        ) : null}
      </View>

      {/* Looks tappable: phone icon, bold and underlined (Design 5.8, AC-21). Tapping hands the
          number to Android, and says so when no app can take it. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Contact number ${order.contact_number}`}
        className="min-h-12 justify-center active:opacity-70"
        onPress={() => dial.open(`tel:${order.contact_number}`)}>
        <Text className="text-xs text-muted-foreground">Contact number</Text>
        <View className="flex-row items-center gap-2">
          <Icon as={Phone} size={16} className="text-primary" />
          <Text className="text-sm font-bold text-primary underline" style={TABULAR}>
            {order.contact_number}
          </Text>
        </View>
      </Pressable>
      {dial.failed ? (
        <Text className="text-sm text-muted-foreground">{errorMessages.noAppForLink}</Text>
      ) : null}

      <View className="flex-row flex-wrap gap-1.5">
        <PriorityBadge priority={order.priority} showAll />
        {full ? <CategoryBadge category={order.category} /> : null}
      </View>

      {full && order.description ? (
        <Text className="text-sm text-navy">{order.description}</Text>
      ) : null}
    </Card>
  );
}
