import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

type Props = {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
};

export function ProfileMenuItem({ icon, label, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 active:bg-muted">
      <Icon as={icon} size={24} className="text-slate-600" />
      <Text className="flex-1 text-base font-semibold text-navy">{label}</Text>
      <Icon as={ChevronRight} size={20} className="text-subtle-foreground" />
    </Pressable>
  );
}
