import { ChevronDown, Info } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { TabHeader } from '@/components/tab-header';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

import type { DayKey } from './calendar-logic';
import { WeekStrip } from './week-strip';

type Props = {
  unreadCount: number;
  onBellPress: () => void;
  monthLabel: string; // month and year of the selected day, e.g. "November 2026"
  onMonthPress: () => void;
  onStatusInfoPress: () => void;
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
  onStatusInfoPress,
  days,
  selectedDay,
  todayKey,
  counts,
  onSelectDay,
}: Props) {
  return (
    <TabHeader>
      <BrandBar unreadCount={unreadCount} onBellPress={onBellPress} />

      {/* 16 dp under the bar, like the heading on every other tab (Design 5.10). */}
      <Text role="heading" className="mt-4 pr-14 text-2xl font-bold text-white">
        Calendar
      </Text>
      {/* Centred on the heading's 32 dp line (top 48 + 16 + 16 - 24 = 56) without adding a row.
          A larger font makes the line taller, so the button sits a little above its centre but
          never reaches the month button. Its parent is the header column, so the whole 48 dp
          target receives touches. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="What the statuses mean"
        className="absolute right-0 top-14 size-12 items-center justify-center rounded-full active:bg-white/10"
        onPress={onStatusInfoPress}>
        <Icon as={Info} size={20} className="text-white" />
      </Pressable>

      {/* Month under the title. It is 32 dp high so the header stays within Home's height, and
          grows only when a large font needs more; hitSlop keeps a 48 dp tap area. It is a direct
          child of the header column, because Android ignores hitSlop outside the parent view. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Choose month and day. Showing ${monthLabel}`}
        hitSlop={{ top: 8, bottom: 8 }}
        className="-ml-2 min-h-8 flex-row items-center gap-1 self-start rounded-lg px-2 active:bg-white/10"
        onPress={onMonthPress}>
        <Text className="text-sm font-semibold text-white" style={TABULAR}>
          {monthLabel}
        </Text>
        <Icon as={ChevronDown} size={18} className="text-white" />
      </Pressable>

      <View className="mt-3">
        <WeekStrip
          days={days}
          selectedDay={selectedDay}
          todayKey={todayKey}
          counts={counts}
          onSelect={onSelectDay}
        />
      </View>
    </TabHeader>
  );
}
