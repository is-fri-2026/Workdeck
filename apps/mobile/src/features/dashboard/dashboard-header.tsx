import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandBar } from '@/components/brand-bar';
import { Text } from '@/components/ui/text';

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

function StatTile({ label, value }: { label: string; value: number | null }) {
  return (
    <View className="flex-1 rounded-xl bg-white/10 px-3 py-3">
      <Text className="text-3xl font-bold text-white" style={TABULAR}>
        {value ?? '–'}
      </Text>
      <Text className="text-xs text-subtle-foreground">{label}</Text>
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
  const insets = useSafeAreaInsets();

  return (
    <View className="bg-navy px-4 pb-5" style={{ paddingTop: insets.top + 8 }}>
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
        <StatTile label="Assigned" value={stats?.assigned ?? null} />
        <StatTile label="Completed" value={stats?.completed ?? null} />
        <StatTile label="Open" value={stats?.open ?? null} />
      </View>
    </View>
  );
}
