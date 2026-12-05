import { BrandBar } from '@/components/brand-bar';
import { TabHeader } from '@/components/tab-header';
import { Text } from '@/components/ui/text';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import type { Period } from './queries';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];

type Props = {
  unreadCount: number;
  onBellPress: () => void;
  period: Period;
  onPeriodChange: (period: Period) => void;
};

// The period switch sits on the navy header, so this header is as tall as Home's (Design 5.10).
// A label wraps to a second line rather than being cut off at large font sizes.
export function StatisticsHeader({ unreadCount, onBellPress, period, onPeriodChange }: Props) {
  return (
    <TabHeader>
      <BrandBar unreadCount={unreadCount} onBellPress={onBellPress} />
      <Text role="heading" className="mt-4 text-2xl font-bold text-white">
        My statistics
      </Text>
      <Text className="mt-1 text-sm text-white/70">Overview of your field work.</Text>

      <ToggleGroup
        type="single"
        value={period}
        className="mt-4 border-white/10 bg-white/10"
        // A tap on the selected segment would clear the value; keep it.
        onValueChange={(next) => next && onPeriodChange(next as Period)}>
        {PERIODS.map((item) => (
          <ToggleGroupItem
            key={item.value}
            value={item.value}
            accessibilityLabel={item.label}
            className="px-1"
            selectedClassName="bg-primary">
            <Text
              numberOfLines={2}
              className={
                period === item.value
                  ? 'text-center text-sm font-bold text-white'
                  : 'text-center text-sm font-medium text-white/80'
              }>
              {item.label}
            </Text>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </TabHeader>
  );
}
