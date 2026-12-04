import type { LucideIcon } from 'lucide-react-native';
import { Building2, Mail, Phone } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandBar } from '@/components/brand-bar';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { initials } from '@/features/dashboard/dashboard-logic';

type Props = {
  fullName: string;
  roleLabel: string;
  unreadCount: number;
  onBellPress: () => void;
  // null when loading failed (no detail lines).
  details: { email: string; company: string | null; phone: string | null } | null;
  loading: boolean;
};

function DetailLine({
  icon,
  text,
  tabular,
}: {
  icon: LucideIcon;
  text: string;
  tabular?: boolean;
}) {
  return (
    <View className="flex-row items-start gap-2 px-6">
      <View className="pt-0.5">
        <Icon as={icon} size={16} className="text-white/70" />
      </View>
      <Text
        className="shrink text-sm text-white/70"
        style={tabular ? { fontVariant: ['tabular-nums'] } : undefined}>
        {text}
      </Text>
    </View>
  );
}

export function ProfileHeader({
  fullName,
  roleLabel,
  unreadCount,
  onBellPress,
  details,
  loading,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View className="bg-navy px-4 pb-8" style={{ paddingTop: insets.top + 8 }}>
      <BrandBar unreadCount={unreadCount} onBellPress={onBellPress} />

      <View className="mt-5 items-center gap-3">
        <Avatar alt={fullName} className="size-20 border border-white/20">
          <AvatarFallback className="bg-slate-600">
            <Text className="text-2xl font-semibold text-white">{initials(fullName)}</Text>
          </AvatarFallback>
        </Avatar>
        <Text role="heading" className="px-4 text-center text-2xl font-bold text-white">
          {fullName}
        </Text>
        <Badge variant="secondary">
          <Text className="text-xs font-medium text-secondary-foreground">{roleLabel}</Text>
        </Badge>

        {loading ? (
          <View className="w-full items-center gap-2" accessibilityLabel="Loading your details">
            <Skeleton className="h-4 w-48 bg-white/20" />
            <Skeleton className="h-4 w-36 bg-white/20" />
          </View>
        ) : details ? (
          <View className="w-full items-center gap-1.5">
            <DetailLine icon={Mail} text={details.email} />
            {details.company ? <DetailLine icon={Building2} text={details.company} /> : null}
            {details.phone ? <DetailLine icon={Phone} text={details.phone} tabular /> : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
