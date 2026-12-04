import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import { Linking, RefreshControl, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-provider';
import { DashboardHeader } from '@/features/dashboard/dashboard-header';
import {
  firstName,
  greetingFor,
  summarize,
} from '@/features/dashboard/dashboard-logic';
import { OrderCard } from '@/features/dashboard/order-card';
import { OrdersEmpty, OrdersError, OrdersSkeleton } from '@/features/dashboard/dashboard-states';
import { useUnreadNotifications } from '@/features/notifications/queries';
import { googleMapsDirectionsUrl } from '@/features/orders/google-maps';
import { useTodayOrders } from '@/features/orders/queries';
import { colors } from '@/lib/colors';
import { formatLongDate } from '@/lib/time';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export default function HomeTab() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { profile } = useAuth();
  const orders = useTodayOrders();
  const unread = useUnreadNotifications();
  const [refreshing, setRefreshing] = useState(false);
  // Only one card is expanded at a time; its Show route / Task details buttons appear on tap.
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { refetch: refetchOrders } = orders;
  const { refetch: refetchUnread } = unread;

  // Refetch whenever the Home tab regains focus. The first focus is the initial load.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refetchOrders();
      void refetchUnread();
    }, [refetchOrders, refetchUnread]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchOrders(), refetchUnread()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchOrders, refetchUnread]);

  const now = new Date();
  const list = orders.data ?? [];
  const fullName = profile?.full_name ?? '';

  return (
    <View className="flex-1 bg-background">
      {isFocused ? <StatusBar style="light" /> : null}
      <ScrollView
        contentContainerClassName="pb-6"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            colors={[colors.brand]}
            progressBackgroundColor={colors.surface}
          />
        }>
        <DashboardHeader
          greeting={greetingFor(now)}
          firstName={firstName(fullName)}
          longDate={formatLongDate(now)}
          unreadCount={unread.data ?? 0}
          stats={orders.isSuccess ? summarize(list) : null}
          onBellPress={() => router.push('/notifications')}
        />

        <View className="gap-3 px-4 pt-5">
          <Text className="text-lg font-semibold text-navy" style={TABULAR}>
            {orders.isSuccess ? `Assigned work orders (${list.length})` : 'Assigned work orders'}
          </Text>

          {orders.isPending ? (
            <OrdersSkeleton />
          ) : orders.isError ? (
            <OrdersError onRetry={() => void refetchOrders()} />
          ) : list.length === 0 ? (
            <OrdersEmpty />
          ) : (
            list.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                expanded={order.id === expandedId}
                onToggle={() => setExpandedId((cur) => (cur === order.id ? null : order.id))}
                onShowRoute={() =>
                  void Linking.openURL(googleMapsDirectionsUrl(order.client_address))
                }
                onOpenDetails={() =>
                  router.push({ pathname: '/orders/[id]', params: { id: order.order_code ?? order.id } })
                }
              />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}
