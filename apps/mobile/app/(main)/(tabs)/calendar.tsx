import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Linking, RefreshControl, ScrollView, View } from 'react-native';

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
import { OrdersEmpty, OrdersError, OrdersSkeleton } from '@/features/dashboard/dashboard-states';
import { useUnreadNotifications } from '@/features/notifications/queries';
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
  const [refreshing, setRefreshing] = useState(false);

  const days = weekDayKeys(selectedDay);
  const week = useWeekOrders(days[0]!);
  const unread = useUnreadNotifications();

  const { refetch: refetchWeek } = week;
  const { refetch: refetchUnread } = unread;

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
    }, [refetchWeek, refetchUnread]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchWeek(), refetchUnread()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchWeek, refetchUnread]);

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
        contentContainerClassName="pb-6"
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
            <DayTimeline
              orders={list}
              expandedId={expandedId}
              onToggle={(id) => setExpandedId((cur) => (cur === id ? null : id))}
              onShowRoute={(order) =>
                void Linking.openURL(googleMapsDirectionsUrl(order.client_address))
              }
              onOpenDetails={openDetails}
            />
          )}
        </View>
      </ScrollView>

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
