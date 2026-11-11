import { ArrowLeft } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/features/orders/order-badges';
import type { Database } from '@/lib/database.types';

type Props = {
  code: string;
  status?: Database['public']['Enums']['order_status'];
  onBack: () => void;
};

// Deep navy header with a light status bar (set by the screen).
export function OrderHeader({ code, status, onBack }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View className="bg-navy px-2 pb-3" style={{ paddingTop: insets.top + 8 }}>
      <View className="flex-row items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-12"
          accessibilityLabel="Back"
          onPress={onBack}>
          <Icon as={ArrowLeft} size={24} className="text-white" />
        </Button>
        <Text
          role="heading"
          accessibilityLabel={`Work order ${code}`}
          className="flex-1 text-xl font-bold text-white"
          style={{ fontVariant: ['tabular-nums'] }}>
          {code}
        </Text>
        {status ? <StatusBadge status={status} /> : null}
        <View className="w-2" />
      </View>
    </View>
  );
}
