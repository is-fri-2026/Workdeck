import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ListFilter } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Linking, RefreshControl, ScrollView, View } from 'react-native';

import { FadeInView } from '@/components/fade-in-view';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-provider';
import { DashboardHeader } from '@/features/dashboard/dashboard-header';
import {
  filterByPriority,
  firstName,
  greetingFor,
  sortHomeOrders,
  summarize,
  type Priority,
} from '@/features/dashboard/dashboard-logic';
import { OrderCard } from '@/features/dashboard/order-card';
import { OrdersEmpty, OrdersError, OrdersSkeleton } from '@/features/dashboard/dashboard-states';
import { PriorityFilterDialog } from '@/features/dashboard/priority-filter-dialog';
import { useUnreadNotifications } from '@/features/notifications/queries';
import { useActiveOrder } from '@/features/orders/active-order';
import { ActiveOrderButton } from '@/features/orders/active-order-button';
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
  const active = useActiveOrder();
  const [refreshing, setRefreshing] = useState(false);
  // Only one card is expanded at a time; its Show route / Task details buttons appear on tap.
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Screen state only, so the filter resets when the app restarts (A-71).
  const [priorities, setPriorities] = useState<Priority[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);

  const { refetch: refetchOrders } = orders;
  const { refetch: refetchUnread } = unread;
  const { refetch: refetchActive } = active;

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
      void refetchActive();
    }, [refetchOrders, refetchUnread, refetchActive]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchOrders(), refetchUnread(), refetchActive()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchOrders, refetchUnread, refetchActive]);

  const now = new Date();
  const list = sortHomeOrders(orders.data ?? []);
  const shown = filterByPriority(list, priorities);
  const filtering = priorities.length > 0;
  const count = filtering ? `${shown.length} of ${list.length}` : `${list.length}`;
  const heading = orders.isSuccess ? `Today's work orders (${count})` : "Today's work orders";
  const fullName = profile?.full_name ?? '';

  return (
    <View className="flex-1 bg-background">
      {isFocused ? <StatusBar style="light" /> : null}
      <ScrollView
        // Room under the last card for the active-order button.
        contentContainerClassName={active.data ? 'pb-24' : 'pb-6'}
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
          <View className="flex-row items-center gap-3">
            <Text className="flex-1 text-lg font-semibold text-navy" style={TABULAR}>
              {heading}
            </Text>
            <Button
              variant="outline"
              className="h-12 rounded-lg px-3"
              accessibilityLabel={
                filtering ? `Filter by priority, ${priorities.length} selected` : 'Filter by priority'
              }
              onPress={() => setFilterOpen(true)}>
              <Icon as={ListFilter} size={16} className="text-navy" />
              <Text style={TABULAR}>{filtering ? `Filter (${priorities.length})` : 'Filter'}</Text>
            </Button>
          </View>

          {orders.isPending ? (
            <OrdersSkeleton />
          ) : orders.isError ? (
            <OrdersError onRetry={() => void refetchOrders()} />
          ) : list.length === 0 ? (
            <OrdersEmpty />
          ) : shown.length === 0 ? (
            <OrdersEmpty message="No work orders match this filter">
              <Button
                variant="outline"
                className="h-12 rounded-lg px-8"
                onPress={() => setPriorities([])}>
                <Text>Clear filter</Text>
              </Button>
            </OrdersEmpty>
          ) : (
            <FadeInView className="gap-3">
              {shown.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  expanded={order.id === expandedId}
                  onToggle={() => setExpandedId((cur) => (cur === order.id ? null : order.id))}
                  onShowRoute={() =>
                    void Linking.openURL(googleMapsDirectionsUrl(order.client_address))
                  }
                  onOpenDetails={() =>
                    router.push({
                      pathname: '/orders/[id]',
                      params: { id: order.order_code ?? order.id },
                    })
                  }
                />
              ))}
            </FadeInView>
          )}
        </View>
      </ScrollView>

      <ActiveOrderButton order={active.data} />

      <PriorityFilterDialog
        open={filterOpen}
        onOpenChange={setFilterOpen}
        selected={priorities}
        onChange={setPriorities}
      />
    </View>
  );
}
