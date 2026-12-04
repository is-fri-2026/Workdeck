import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { KeyRound, Mail } from 'lucide-react-native';
import { useCallback, useRef } from 'react';
import { ScrollView, View } from 'react-native';

import { useAuth } from '@/features/auth/auth-provider';
import { OrdersError } from '@/features/dashboard/dashboard-states';
import { useUnreadNotifications } from '@/features/notifications/queries';
import { ProfileHeader } from '@/features/profile/profile-header';
import { ProfileMenuItem } from '@/features/profile/profile-menu-item';
import { useMyProfileDetails } from '@/features/profile/queries';
import { SignOutButton } from '@/features/profile/sign-out-button';
import { errorMessages } from '@/lib/errors';
import { roleLabels } from '@/lib/labels';

// Technician profile (TEC-14, task 006): who I am, change password, change email, sign out.
export default function ProfileTab() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { profile } = useAuth();
  const details = useMyProfileDetails();
  const unread = useUnreadNotifications();

  const { refetch: refetchUnread } = unread;

  // Refetch the unread count whenever the tab regains focus. The first focus is the initial load.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refetchUnread();
    }, [refetchUnread]),
  );

  const row = details.data;

  return (
    <View className="flex-1 bg-background">
      {isFocused ? <StatusBar style="light" /> : null}
      <ScrollView contentContainerClassName="pb-8" showsVerticalScrollIndicator={false}>
        <ProfileHeader
          fullName={profile?.full_name ?? ''}
          roleLabel={profile ? roleLabels[profile.role] : roleLabels.technician}
          unreadCount={unread.data ?? 0}
          onBellPress={() => router.push('/notifications')}
          loading={details.isPending}
          details={
            row
              ? { email: row.email, company: row.companies?.name ?? null, phone: row.phone || null }
              : null
          }
        />

        <View className="gap-4 px-4 pt-4">
          {details.isError ? (
            <OrdersError
              message={errorMessages.profileLoadFailed}
              onRetry={() => void details.refetch()}
            />
          ) : null}

          <View className="gap-3">
            <ProfileMenuItem
              icon={KeyRound}
              label="Change password"
              onPress={() => router.push('/account/change-password')}
            />
            <ProfileMenuItem
              icon={Mail}
              label="Change email"
              onPress={() => router.push('/account/change-email')}
            />
          </View>

          <SignOutButton />
        </View>
      </ScrollView>
    </View>
  );
}
