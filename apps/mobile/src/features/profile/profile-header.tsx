import { Info } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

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
// and phone. Under them, the 72 dp avatar with the role badge below it, and to its right the
// name and the specializations, one per line (F33). The name and each tag stay on one line
// (a long one ends in "…"), so the header stays within the shared tab-header height:
// 48 + 16 + 32 + 12 = 108 dp above the row, and the row is at most 100 dp
// (avatar 72 + 4 + badge 22 = 98; name 32 + 4 + 3 tags × 20 + 2 × 2 = 100), so 208 of about 212.
// With fewer tags the right column is shorter and centred on the avatar column.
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
        <View className="items-center gap-1">
          <Avatar alt={fullName} className="size-[72px] border border-white/20">
            <AvatarFallback className="bg-slate-600">
              <Text className="text-2xl font-semibold text-white">{initials(fullName)}</Text>
            </AvatarFallback>
          </Avatar>
          <Badge variant="secondary">
            <Text className="text-xs font-medium text-secondary-foreground">{roleLabel}</Text>
          </Badge>
        </View>
        <View className="flex-1 items-start gap-1">
          <Text numberOfLines={1} className="text-2xl font-bold text-white">
            {fullName}
          </Text>
          {tags.length > 0 ? (
            // One element for screen readers, so the full names are read even when cut off.
            <View
              accessible
              accessibilityLabel={`Specializations: ${tags.join(', ')}`}
              className="max-w-full gap-0.5">
              {tags.map((specialization) => (
                <View
                  key={specialization}
                  className="max-w-full self-start rounded-md bg-white/10 px-2 py-0.5">
                  <Text numberOfLines={1} className="text-xs font-medium text-white">
                    {specialization}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </TabHeader>
  );
}
