import { useRouter } from 'expo-router';
import { Coffee, Timer } from 'lucide-react-native';
import { Pressable } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

import type { ActiveOrder } from './active-order';

// Floating shortcut to the order with my running clock (A-76), bottom right on Home and Calendar,
// just above the tab bar. Renders nothing without one. Its shadow is the named exception to
// "buttons have no shadow" (Design 5.1), because it floats over the list.
export function ActiveOrderButton({ order }: { order: ActiveOrder | null | undefined }) {
  const router = useRouter();
  if (!order) return null;

  const label = order.onBreak ? 'On break' : 'Active order';

  return (
    <Animated.View
      style={{ position: 'absolute', right: 16, bottom: 16 }}
      entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}${order.orderCode ? ` ${order.orderCode}` : ''}. Opens the work order.`}
        className="min-h-12 flex-row items-center gap-2 rounded-full bg-primary px-5 py-3 shadow-lg shadow-black/25 active:bg-primary/90"
        onPress={() =>
          router.push({ pathname: '/orders/[id]', params: { id: order.orderCode ?? order.id } })
        }>
        <Icon as={order.onBreak ? Coffee : Timer} size={18} className="text-white" />
        <Text numberOfLines={1} className="text-sm font-bold text-white">
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
