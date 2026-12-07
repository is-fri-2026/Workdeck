import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatMonthYear } from '@/lib/time';
import { cn } from '@/lib/utils';

import {
  DAY_COLUMN_MAX_FONT_SCALE,
  dayA11yLabel,
  dayNumber,
  monthAnchor,
  monthGrid,
  monthIndexOf,
  monthShort,
  pickerYearBounds,
  WEEKDAY_HEADERS,
  yearOf,
  type DayKey,
} from './calendar-logic';
import { useMonthOrderDays } from './queries';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDay: DayKey;
  todayKey: DayKey;
  onSelect: (day: DayKey) => void; // the parent selects the day and closes the dialog
};

// Two steps in one dialog: a month, then a day in it (task 004, decisions 2, 4, 11, 13).
export function MonthPickerDialog({ open, onOpenChange, selectedDay, todayKey, onSelect }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4 p-4">
        {/* Content unmounts while closed, so every open starts on the month step. */}
        <PickerBody selectedDay={selectedDay} todayKey={todayKey} onSelect={onSelect} />
      </DialogContent>
    </Dialog>
  );
}

function PickerBody({
  selectedDay,
  todayKey,
  onSelect,
}: Pick<Props, 'selectedDay' | 'todayKey' | 'onSelect'>) {
  const bounds = pickerYearBounds(todayKey);
  const [step, setStep] = useState<'month' | 'day'>('month');
  const [year, setYear] = useState(() =>
    Math.min(bounds.max, Math.max(bounds.min, yearOf(selectedDay))),
  );
  const [monthIndex, setMonthIndex] = useState(() => monthIndexOf(selectedDay));
  const orderDays = useMonthOrderDays(year, monthIndex, step === 'day');

  const todayButton = (
    <Button variant="outline" className="h-12 flex-1 rounded-lg" onPress={() => onSelect(todayKey)}>
      <Text>Today</Text>
    </Button>
  );

  if (step === 'month') {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Choose a month</DialogTitle>
        </DialogHeader>

        <View className="flex-row items-center justify-between">
          <YearArrow
            direction="previous"
            disabled={year <= bounds.min}
            onPress={() => setYear((y) => y - 1)}
          />
          <Text className="text-lg font-semibold text-navy" style={TABULAR}>
            {year}
          </Text>
          <YearArrow
            direction="next"
            disabled={year >= bounds.max}
            onPress={() => setYear((y) => y + 1)}
          />
        </View>

        <View className="flex-row flex-wrap">
          {Array.from({ length: 12 }, (_, m) => {
            const selected = year === yearOf(selectedDay) && m === monthIndexOf(selectedDay);
            const current = year === yearOf(todayKey) && m === monthIndexOf(todayKey);
            return (
              <View key={m} className="w-1/3 p-1">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${format(monthAnchor(year, m), 'MMMM yyyy')}${current ? ', this month' : ''}`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setMonthIndex(m);
                    setStep('day');
                  }}
                  className={cn(
                    'min-h-12 items-center justify-center rounded-lg',
                    selected ? 'bg-primary' : 'active:bg-accent',
                    !selected && current && 'border border-primary',
                  )}>
                  <Text
                    className={cn(
                      'text-base font-medium',
                      selected ? 'text-white' : current ? 'text-primary' : 'text-navy',
                    )}>
                    {monthShort(m)}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        <DialogFooter className="flex-row">{todayButton}</DialogFooter>
      </>
    );
  }

  const withOrders = new Set(orderDays.data ?? []);

  return (
    <>
      <DialogHeader>
        <DialogTitle style={TABULAR}>
          {formatMonthYear(monthAnchor(year, monthIndex))}
        </DialogTitle>
      </DialogHeader>

      <View className="gap-2">
        <View className="flex-row" importantForAccessibility="no-hide-descendants">
          {WEEKDAY_HEADERS.map((label) => (
            <Text
              key={label}
              maxFontSizeMultiplier={DAY_COLUMN_MAX_FONT_SCALE}
              className="flex-1 text-center text-xs font-medium text-muted-foreground">
              {label}
            </Text>
          ))}
        </View>

        {monthGrid(year, monthIndex).map((week, row) => (
          <View key={row} className="flex-row">
            {week.map((day, col) =>
              day ? (
                <DayCell
                  key={day}
                  day={day}
                  selected={day === selectedDay}
                  isToday={day === todayKey}
                  hasOrders={withOrders.has(day)}
                  onPress={() => onSelect(day)}
                />
              ) : (
                <View key={`blank-${col}`} className="h-12 flex-1" />
              ),
            )}
          </View>
        ))}
      </View>

      <DialogFooter className="flex-row gap-3">
        <Button
          variant="outline"
          className="h-12 flex-1 rounded-lg"
          accessibilityLabel="Back to months"
          onPress={() => setStep('month')}>
          <Icon as={ChevronLeft} size={18} className="text-navy" />
          <Text>Months</Text>
        </Button>
        {todayButton}
      </DialogFooter>
    </>
  );
}

function YearArrow({
  direction,
  disabled,
  onPress,
}: {
  direction: 'previous' | 'next';
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-12 rounded-lg"
      disabled={disabled}
      accessibilityLabel={direction === 'previous' ? 'Previous year' : 'Next year'}
      accessibilityState={{ disabled }}
      onPress={onPress}>
      <Icon
        as={direction === 'previous' ? ChevronLeft : ChevronRight}
        size={20}
        className="text-navy"
      />
    </Button>
  );
}

function DayCell({
  day,
  selected,
  isToday,
  hasOrders,
  onPress,
}: {
  day: DayKey;
  selected: boolean;
  isToday: boolean;
  hasOrders: boolean;
  onPress: () => void;
}) {
  const label = [dayA11yLabel(day), isToday ? 'today' : null, hasOrders ? 'has work orders' : null]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="h-12 flex-1 items-center justify-center gap-0.5 px-0.5 active:opacity-70">
      {/* The marker is a circle inside the press area, at most 36 dp and narrower when the
          screen is, so neighbours never touch (large display size, narrow phones). Yoga takes
          the aspect-ratio height from the full cell width before max-w-9 applies, so max-h-9
          keeps it square. */}
      <View
        className={cn(
          'aspect-square max-h-9 w-full max-w-9 items-center justify-center rounded-full',
          selected && 'bg-primary',
          !selected && isToday && 'border border-primary',
        )}>
        <Text
          className={cn(
            'text-sm font-medium',
            selected ? 'text-white' : isToday ? 'text-primary' : 'text-navy',
          )}
          maxFontSizeMultiplier={DAY_COLUMN_MAX_FONT_SCALE}
          numberOfLines={1}
          style={TABULAR}>
          {dayNumber(day)}
        </Text>
      </View>
      {/* Below the circle, so it stays brand blue on a selected day too. */}
      <View className={cn('size-1 rounded-full', hasOrders ? 'bg-primary' : 'bg-transparent')} />
    </Pressable>
  );
}
