import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/colors';

import { ErrorAlert } from './details-states';
import type { ScreenState } from './screen-state';

type Props = {
  state: ScreenState;
  /** The action that is currently running, if any. */
  busy: 'accept' | 'start' | 'finish' | null;
  error: unknown;
  onAccept: () => void;
  onDecline: () => void;
  onStart: () => void;
  onFinish: () => void;
};

// Fixed bottom bar. It only hides or disables controls; the database decides (Tech.md 1).
export function ActionBar({ state, busy, error, onAccept, onDecline, onStart, onFinish }: Props) {
  const insets = useSafeAreaInsets();
  const hasActions =
    state.canAccept || state.canDecline || state.canStart || state.canFinish;
  if (!hasActions && !error) return null;

  return (
    <View
      className="gap-2 border-t border-border bg-background px-4 pt-3"
      style={{ paddingBottom: insets.bottom + 12 }}>
      <ErrorAlert error={error} />
      {state.startDisabled ? (
        <Text className="text-center text-sm text-muted-foreground">
          Work can start once everyone assigned has accepted.
        </Text>
      ) : null}
      <View className="flex-row gap-3">
        {state.canDecline ? (
          <Button
            variant="outline"
            className="h-12 flex-1 rounded-lg"
            disabled={busy !== null}
            onPress={onDecline}>
            <Text className="text-base font-semibold">Decline</Text>
          </Button>
        ) : null}
        {state.canAccept ? (
          <Button className="h-12 flex-1 rounded-lg" disabled={busy !== null} onPress={onAccept}>
            {busy === 'accept' ? <ActivityIndicator color={colors.surface} /> : null}
            <Text className="text-base font-semibold">Accept</Text>
          </Button>
        ) : null}
        {state.canStart ? (
          <Button
            className="h-12 flex-1 rounded-lg"
            disabled={state.startDisabled || busy !== null}
            onPress={onStart}>
            {busy === 'start' ? <ActivityIndicator color={colors.surface} /> : null}
            <Text className="text-base font-semibold">Start work</Text>
          </Button>
        ) : null}
        {state.canFinish ? (
          <Button className="h-12 flex-1 rounded-lg" disabled={busy !== null} onPress={onFinish}>
            {busy === 'finish' ? <ActivityIndicator color={colors.surface} /> : null}
            <Text className="text-base font-semibold">Finish service</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
}
