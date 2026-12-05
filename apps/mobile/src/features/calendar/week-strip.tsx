import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

import {
  DAY_COLUMN_MAX_FONT_SCALE,
  dayA11yLabel,
  dayNumber,
  weekdayShort,
  type DayKey,
} from './calendar-logic';

type Props = {
  days: DayKey[]; // Monday to Sunday
  selectedDay: DayKey;
  todayKey: DayKey;
  counts: Map<DayKey, number> | null; // null while loading or after an error: no dots
  onSelect: (day: DayKey) => void;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

function countLabel(count: number): string {
  if (count === 0) return 'no work orders';
  return count === 1 ? '1 work order' : `${count} work orders`;
}

// Mon–Sun chips on the navy header (task 004). Selected uses the brand blue (Design 2.1),
// today has an outline, and a dot marks a day with at least one order.
export function WeekStrip({ days, selectedDay, todayKey, counts, onSelect }: Props) {
  return (
    <View className="flex-row gap-1">
      {days.map((day) => {
        const selected = day === selectedDay;
        const isToday = day === todayKey;
        const count = counts?.get(day) ?? 0;
        const label = [
          dayA11yLabel(day),
          isToday ? 'today' : null,
          counts ? countLabel(count) : null,
        ]
          .filter(Boolean)
          .join(', ');

        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onSelect(day)}
            className={cn(
              'min-h-16 flex-1 items-center justify-center gap-0.5 rounded-xl py-2',
              selected ? 'bg-primary' : 'active:bg-white/10',
              !selected && isToday && 'border border-white/40',
            )}>
            <Text
              maxFontSizeMultiplier={DAY_COLUMN_MAX_FONT_SCALE}
              numberOfLines={1}
              className={cn(
                'text-xs font-medium',
                selected ? 'text-white' : 'text-subtle-foreground',
              )}>
              {weekdayShort(day)}
            </Text>
            <Text
              maxFontSizeMultiplier={DAY_COLUMN_MAX_FONT_SCALE}
              numberOfLines={1}
              className="text-lg font-bold text-white"
              style={TABULAR}>
              {dayNumber(day)}
            </Text>
            <View
              className={cn(
                'size-1.5 rounded-full',
                count > 0 ? (selected ? 'bg-white' : 'bg-primary') : 'bg-transparent',
              )}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
