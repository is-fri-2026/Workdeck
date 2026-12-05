import { useRouter } from 'expo-router';
import { ArrowLeft, Bell } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FadeInView } from '@/components/fade-in-view';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { OrdersEmpty, OrdersError, OrdersSkeleton } from '@/features/dashboard/dashboard-states';
import { useMarkNotificationsRead } from '@/features/notifications/mutations';
import { NotificationRow } from '@/features/notifications/notification-row';
import {
  useNotifications,
  useUnreadNotifications,
  type AppNotification,
} from '@/features/notifications/queries';
import { ErrorAlert } from '@/features/order-details/details-states';
import { colors } from '@/lib/colors';
import { errorMessages } from '@/lib/errors';

// In-app notification list (TEC-16, task 007). Not AccountScaffold: a FlatList can't nest in
// its ScrollView, and it has no slot for the header action.
export default function NotificationsScreen() {
  const router = useRouter();
  const notifications = useNotifications();
  const unread = useUnreadNotifications();
  // Two instances: only a failed "Mark all as read" is shown; a row tap fails silently.
  const markOne = useMarkNotificationsRead();
  const markAll = useMarkNotificationsRead();
  const [refreshing, setRefreshing] = useState(false);

  // The clock behind the rows' relative times.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  async function refresh() {
    setNow(Date.now());
    setRefreshing(true);
    try {
      await Promise.all([notifications.refetch(), unread.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }

  function open(notification: AppNotification) {
    if (notification.read_at === null) markOne.mutate([notification.id]);
    if (notification.work_orders !== null) {
      router.push({ pathname: '/orders/[id]', params: { id: notification.work_order_id } });
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-2 pt-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-12"
          accessibilityLabel="Back"
          onPress={() => router.back()}>
          <Icon as={ArrowLeft} size={24} className="text-navy" />
        </Button>
        {(unread.data ?? 0) > 0 ? (
          <Button
            variant="ghost"
            className="h-12 rounded-lg"
            disabled={markAll.isPending}
            onPress={() => markAll.mutate(null)}>
            {markAll.isPending ? <ActivityIndicator color={colors.textSecondary} /> : null}
            <Text className="text-muted-foreground">Mark all as read</Text>
          </Button>
        ) : null}
      </View>

      <Text role="heading" className="px-6 pb-4 pt-2 text-2xl font-bold text-navy">
        Notifications
      </Text>

      {markAll.error ? (
        <View className="px-4 pb-3">
          <ErrorAlert error={markAll.error} />
        </View>
      ) : null}

      {/* One list for every state, so pull-to-refresh also works when empty or failed. */}
      {/* The key remounts the list once loading ends, so the rows fade in together. */}
      <FadeInView key={notifications.isSuccess ? 'loaded' : 'waiting'} style={{ flex: 1 }}>
        <FlatList
          data={notifications.isError ? [] : (notifications.data ?? [])}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <NotificationRow notification={item} now={now} onPress={() => open(item)} />
          )}
          contentContainerClassName="gap-3 px-4 pb-8"
          ListEmptyComponent={
            notifications.isPending ? (
              <OrdersSkeleton />
            ) : notifications.isError ? (
              <OrdersError
                message={errorMessages.notificationsLoadFailed}
                onRetry={() => void notifications.refetch()}
              />
            ) : (
              <OrdersEmpty icon={Bell} message="No notifications yet" />
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              colors={[colors.brand]}
              progressBackgroundColor={colors.surface}
            />
          }
        />
      </FadeInView>
    </SafeAreaView>
  );
}
