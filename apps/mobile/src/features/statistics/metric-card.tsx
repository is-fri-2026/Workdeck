import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Props = {
  icon: LucideIcon;
  label: string;
  value: string;
  // Icon circle colors, as classNames.
  circleClassName: string;
  iconClassName: string;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export function MetricCard({ icon, label, value, circleClassName, iconClassName }: Props) {
  return (
    <Card
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="flex-row items-center gap-4 rounded-xl p-4">
      <View className={cn('size-12 items-center justify-center rounded-full', circleClassName)}>
        <Icon as={icon} size={24} className={iconClassName} />
      </View>
      <View className="flex-1">
        <Text className="text-sm text-muted-foreground">{label}</Text>
        <Text className="text-2xl font-bold text-navy" style={TABULAR}>
          {value}
        </Text>
      </View>
    </Card>
  );
}
