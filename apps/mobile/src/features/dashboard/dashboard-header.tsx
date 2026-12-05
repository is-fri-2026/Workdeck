import { View } from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { TabHeader } from '@/components/tab-header';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Stats = { assigned: number; completed: number; open: number } | null;

type Props = {
  greeting: string;
  firstName: string;
  longDate: string;
  unreadCount: number;
  stats: Stats; // null while loading or after an error
  onBellPress: () => void;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

// `className` colors the tile, and a colored tile takes a white label. Completed uses the darker
// green #15803D (Design 2.4), because white on the Completed status green #059669 is only 3.8:1.
function StatTile({
  label,
  value,
  className,
}: {
  label: string;
  value: number | null;
  className?: string;
}) {
  return (
    <View className={cn('flex-1 rounded-xl bg-white/10 px-3 py-3', className)}>
      <Text className="text-3xl font-bold text-white" style={TABULAR}>
        {value ?? '–'}
      </Text>
      <Text className={cn('text-xs text-subtle-foreground', className && 'text-white')}>
        {label}
      </Text>
    </View>
  );
}

export function DashboardHeader({
  greeting,
  firstName,
  longDate,
  unreadCount,
  stats,
  onBellPress,
}: Props) {
  return (
    <TabHeader>
      <BrandBar unreadCount={unreadCount} onBellPress={onBellPress} />

      <View className="mt-4 gap-1">
        <Text className="text-2xl font-bold text-white">
          {greeting}, {firstName}!
        </Text>
        <Text className="text-sm text-subtle-foreground" style={TABULAR}>
          {longDate}
        </Text>
      </View>

      <View className="mt-4 flex-row gap-3">
        <StatTile label="Assigned" value={stats?.assigned ?? null} className="bg-primary" />
        <StatTile
          label="Completed"
          value={stats?.completed ?? null}
          className="bg-category-installation-foreground"
        />
        <StatTile label="Open" value={stats?.open ?? null} />
      </View>
    </TabHeader>
  );
}
