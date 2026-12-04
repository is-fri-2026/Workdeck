import { ChevronDown } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandBar } from '@/components/brand-bar';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

import type { DayKey } from './calendar-logic';
import { WeekStrip } from './week-strip';

type Props = {
  unreadCount: number;
  onBellPress: () => void;
  monthLabel: string; // month and year of the selected day, e.g. "November 2026"
  onMonthPress: () => void;
  days: DayKey[];
  selectedDay: DayKey;
  todayKey: DayKey;
  counts: Map<DayKey, number> | null;
  onSelectDay: (day: DayKey) => void;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export function CalendarHeader({
  unreadCount,
  onBellPress,
  monthLabel,
  onMonthPress,
  days,
  selectedDay,
  todayKey,
  counts,
  onSelectDay,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View className="bg-navy px-4 pb-4" style={{ paddingTop: insets.top + 8 }}>
      <BrandBar unreadCount={unreadCount} onBellPress={onBellPress} />

      <View className="mt-4 flex-row items-center justify-between gap-2">
        <Text role="heading" className="text-2xl font-bold text-white">
          Calendar
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Choose month and day. Showing ${monthLabel}`}
          className="min-h-12 flex-row items-center gap-1 rounded-lg px-2 active:bg-white/10"
          onPress={onMonthPress}>
          <Text className="text-sm font-semibold text-white" style={TABULAR}>
            {monthLabel}
          </Text>
          <Icon as={ChevronDown} size={18} className="text-white" />
        </Pressable>
      </View>

      <View className="mt-4">
        <WeekStrip
          days={days}
          selectedDay={selectedDay}
          todayKey={todayKey}
          counts={counts}
          onSelect={onSelectDay}
        />
      </View>
    </View>
  );
}
