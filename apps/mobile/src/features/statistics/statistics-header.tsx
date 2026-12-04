import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandBar } from '@/components/brand-bar';
import { Text } from '@/components/ui/text';

type Props = {
  unreadCount: number;
  onBellPress: () => void;
};

export function StatisticsHeader({ unreadCount, onBellPress }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View className="bg-navy px-4 pb-5" style={{ paddingTop: insets.top + 8 }}>
      <BrandBar unreadCount={unreadCount} onBellPress={onBellPress} />
      <Text role="heading" className="mt-4 text-2xl font-bold text-white">
        My statistics
      </Text>
      <Text className="mt-1 text-sm text-white/70">Overview of your field work.</Text>
    </View>
  );
}
