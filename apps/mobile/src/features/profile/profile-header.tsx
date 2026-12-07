import { Info } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { TabHeader } from '@/components/tab-header';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { initials } from '@/features/dashboard/dashboard-logic';

type Props = {
  fullName: string;
  roleLabel: string;
  unreadCount: number;
  onBellPress: () => void;
  // Up to 3 are shown (F15); none while loading or when there are none.
  specializations: string[];
  // Opens the company, email and phone (F13).
  onDetailsPress: () => void;
};

// Navy Profile header (Design 5.10). The Workdeck bar and the "My profile" heading sit exactly
// where the other tabs have theirs, with an (i) under the bell that opens the company, email
// and phone. Under them, the avatar with the role, name and specializations to its right.
// The name stays on one line (a long one ends in "…") and the tags scroll sideways, so the
// header stays within the shared tab-header height (48 + 16 + 32 + 12 + 96 = 204 dp of content).
export function ProfileHeader({
  fullName,
  roleLabel,
  unreadCount,
  onBellPress,
  specializations,
  onDetailsPress,
}: Props) {
  const tags = specializations.slice(0, 3);

  return (
    <TabHeader follow>
      <BrandBar unreadCount={unreadCount} onBellPress={onBellPress} />
      <Text role="heading" className="mt-4 pr-14 text-2xl font-bold text-white">
        My profile
      </Text>
      {/* Under the bell, centred on the heading line like Calendar's (i): 48 + 16 + 16 - 24 = 56
          (`top-14`). Its parent is the header column, so the whole 48 dp target gets touches. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="My details: company, email and phone"
        className="absolute right-0 top-14 size-12 items-center justify-center rounded-full active:bg-white/10"
        onPress={onDetailsPress}>
        <Icon as={Info} size={20} className="text-white" />
      </Pressable>

      <View className="mt-3 flex-row items-center gap-4">
        <Avatar alt={fullName} className="size-24 border border-white/20">
          <AvatarFallback className="bg-slate-600">
            <Text className="text-3xl font-semibold text-white">{initials(fullName)}</Text>
          </AvatarFallback>
        </Avatar>
        <View className="flex-1 items-start gap-1">
          <Badge variant="secondary">
            <Text className="text-xs font-medium text-secondary-foreground">{roleLabel}</Text>
          </Badge>
          <Text numberOfLines={1} className="text-2xl font-bold text-white">
            {fullName}
          </Text>
          {tags.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-0.5 self-stretch"
              contentContainerClassName="gap-1.5"
              accessibilityLabel={`Specializations: ${tags.join(', ')}`}>
              {tags.map((specialization) => (
                <View key={specialization} className="rounded-md bg-white/10 px-2 py-1">
                  <Text className="text-xs font-medium text-white">{specialization}</Text>
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </TabHeader>
  );
}
