import { Pause, Play } from 'lucide-react-native';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { WorkStateBadge } from '@/features/orders/order-badges';
import { colors } from '@/lib/colors';
import type { Database } from '@/lib/database.types';
import { formatClock } from '@/lib/time';

type Props = {
  workState: Database['public']['Enums']['work_state'];
  seconds: number;
  showBreakButton: boolean;
  breakPending: boolean;
  onPause: () => void;
  onResume: () => void;
};

// My personal time only (Tech.md 8.4). The value is computed by the screen from server timestamps.
export function WorkTimerCard({
  workState,
  seconds,
  showBreakButton,
  breakPending,
  onPause,
  onResume,
}: Props) {
  const onBreak = workState === 'on_break';
  return (
    <View className="flex-row items-center gap-3 rounded-xl bg-brand-tint p-4">
      <View className="flex-1 gap-1">
        <Text className="text-xs font-medium text-muted-foreground">Work time</Text>
        <Text
          accessibilityRole="timer"
          accessibilityLabel={`Work time ${formatClock(seconds)}`}
          className="text-3xl font-bold text-navy"
          style={{ fontVariant: ['tabular-nums'] }}>
          {formatClock(seconds)}
        </Text>
        <View className="flex-row">
          <WorkStateBadge state={workState} />
        </View>
      </View>
      {showBreakButton ? (
        <Button
          size="icon"
          className="size-14 rounded-full"
          disabled={breakPending}
          accessibilityLabel={onBreak ? 'Resume work' : 'Pause for a break'}
          onPress={onBreak ? onResume : onPause}>
          {breakPending ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <Icon as={onBreak ? Play : Pause} size={24} className="text-primary-foreground" />
          )}
        </Button>
      ) : null}
    </View>
  );
}
