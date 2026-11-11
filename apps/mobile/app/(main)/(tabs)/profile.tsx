import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-provider';
import { initials } from '@/features/dashboard/dashboard-logic';

// Stub: the real Profile screen is a later task. Hosts Sign out for now.
export default function ProfileTab() {
  const { profile, signOut } = useAuth();
  const fullName = profile?.full_name ?? '';

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 items-center justify-center gap-6 px-6">
        <View className="items-center gap-3">
          <Avatar alt={fullName} className="size-16 border border-border">
            <AvatarFallback className="bg-slate-200">
              <Text className="text-xl font-semibold text-muted-foreground">
                {initials(fullName)}
              </Text>
            </AvatarFallback>
          </Avatar>
          <Text className="text-2xl font-bold text-navy">{fullName}</Text>
        </View>
        <Button variant="outline" className="h-12 rounded-lg px-8" onPress={() => void signOut()}>
          <Text className="text-sm font-medium">Sign out</Text>
        </Button>
      </View>
    </SafeAreaView>
  );
}
