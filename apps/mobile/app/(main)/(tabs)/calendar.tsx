import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Linking, RefreshControl, ScrollView, View } from 'react-native';

import { FadeInView } from '@/components/fade-in-view';
import { CalendarHeader } from '@/features/calendar/calendar-header';
import {
  dayKeyToDate,
  groupByDay,
  weekDayKeys,
  type DayKey,
} from '@/features/calendar/calendar-logic';
import { DayTimeline } from '@/features/calendar/day-timeline';
import { MonthPickerDialog } from '@/features/calendar/month-picker-dialog';
import { useWeekOrders, type CalendarOrder } from '@/features/calendar/queries';
import { StatusLegendDialog } from '@/features/calendar/status-legend-dialog';
import { OrdersEmpty, OrdersError, OrdersSkeleton } from '@/features/dashboard/dashboard-states';
import { useUnreadNotifications } from '@/features/notifications/queries';
import { useActiveOrder } from '@/features/orders/active-order';
import { ActiveOrderButton } from '@/features/orders/active-order-button';
import { googleMapsDirectionsUrl } from '@/features/orders/google-maps';
import { colors } from '@/lib/colors';
import { dayKey, formatMonthYear } from '@/lib/time';

// Technician weekly calendar (TEC-4, task 004). The tab stays mounted, so the selected day
// survives tab switches until the app restarts (decision 15).
export default function CalendarTab() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const todayKey = dayKey(new Date());

  const [selectedDay, setSelectedDay] = useState<DayKey>(todayKey);
  // Only one card is expanded at a time, like Home.
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const days = weekDayKeys(selectedDay);
  const week = useWeekOrders(days[0]!);
  const unread = useUnreadNotifications();
  const active = useActiveOrder();

  const { refetch: refetchWeek } = week;
  const { refetch: refetchUnread } = unread;
  const { refetch: refetchActive } = active;

  // Refetch whenever the Calendar tab regains focus. The first focus is the initial load.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refetchWeek();
      void refetchUnread();
      void refetchActive();
    }, [refetchWeek, refetchUnread, refetchActive]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchWeek(), refetchUnread(), refetchActive()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchWeek, refetchUnread, refetchActive]);

  const byDay = useMemo(() => (week.data ? groupByDay(week.data) : null), [week.data]);
  const counts = useMemo(
    () => (byDay ? new Map([...byDay].map(([day, list]) => [day, list.length])) : null),
    [byDay],
  );
  const list = byDay?.get(selectedDay) ?? [];

  function selectDay(day: DayKey) {
    setSelectedDay(day);
    setExpandedId(null);
  }

  function openDetails(order: CalendarOrder) {
    router.push({ pathname: '/orders/[id]', params: { id: order.order_code ?? order.id } });
  }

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
        <CalendarHeader
          unreadCount={unread.data ?? 0}
          onBellPress={() => router.push('/notifications')}
          monthLabel={formatMonthYear(dayKeyToDate(selectedDay))}
          onMonthPress={() => setPickerOpen(true)}
          onStatusInfoPress={() => setLegendOpen(true)}
          days={days}
          selectedDay={selectedDay}
          todayKey={todayKey}
          counts={counts}
          onSelectDay={selectDay}
        />

        <View className="px-4 pt-5">
          {week.isPending ? (
            <OrdersSkeleton />
          ) : week.isError ? (
            <OrdersError onRetry={() => void refetchWeek()} />
          ) : list.length === 0 ? (
            <OrdersEmpty message="No work orders on this day" />
          ) : (
            <FadeInView>
              <DayTimeline
                orders={list}
                expandedId={expandedId}
                onToggle={(id) => setExpandedId((cur) => (cur === id ? null : id))}
                onShowRoute={(order) =>
                  void Linking.openURL(googleMapsDirectionsUrl(order.client_address))
                }
                onOpenDetails={openDetails}
              />
            </FadeInView>
          )}
        </View>
      </ScrollView>

      <ActiveOrderButton order={active.data} />

      <StatusLegendDialog open={legendOpen} onOpenChange={setLegendOpen} />
      <MonthPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selectedDay={selectedDay}
        todayKey={todayKey}
        onSelect={(day) => {
          selectDay(day);
          setPickerOpen(false);
        }}
      />
    </View>
  );
}
