import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CheckCircle2, Clock, Timer } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { FadeInView } from '@/components/fade-in-view';
import { OrdersError } from '@/features/dashboard/dashboard-states';
import { useUnreadNotifications } from '@/features/notifications/queries';
import { MetricCard } from '@/features/statistics/metric-card';
import { useMyStatistics, useWeeklyCompleted, type Period } from '@/features/statistics/queries';
import { StatisticsHeader } from '@/features/statistics/statistics-header';
import {
  MetricCardsSkeleton,
  WeeklyChartSkeleton,
} from '@/features/statistics/statistics-states';
import { WeeklyChart } from '@/features/statistics/weekly-chart';
import { colors } from '@/lib/colors';
import { errorMessages } from '@/lib/errors';
import { formatDurationExact } from '@/lib/time';

// Technician statistics (TEC-13, task 005). The tab stays mounted, so the period survives
// tab switches until the app restarts (decision 10).
export default function StatisticsTab() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const [period, setPeriod] = useState<Period>('month');
  const [refreshing, setRefreshing] = useState(false);

  const stats = useMyStatistics(period);
  const weekly = useWeeklyCompleted();
  const unread = useUnreadNotifications();

  const { refetch: refetchStats } = stats;
  const { refetch: refetchWeekly } = weekly;
  const { refetch: refetchUnread } = unread;

  // Refetch whenever the tab regains focus. The first focus is the initial load.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refetchStats();
      void refetchWeekly();
      void refetchUnread();
    }, [refetchStats, refetchWeekly, refetchUnread]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchStats(), refetchWeekly(), refetchUnread()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchStats, refetchWeekly, refetchUnread]);

  const retry = () => {
    void refetchStats();
    void refetchWeekly();
  };

  const data = stats.data;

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
        <StatisticsHeader
          unreadCount={unread.data ?? 0}
          onBellPress={() => router.push('/notifications')}
          period={period}
          onPeriodChange={setPeriod}
        />

        <View className="gap-4 px-4 pt-4">
          {stats.isError || weekly.isError ? (
            <OrdersError onRetry={retry} message={errorMessages.statisticsLoadFailed} />
          ) : (
            <>
              {data ? (
                <FadeInView className="gap-3">
                  <MetricCard
                    icon={CheckCircle2}
                    label="Completed orders"
                    value={String(data.completedOrders)}
                    circleClassName="bg-status-completed"
                    iconClassName="text-status-completed-foreground"
                  />
                  <MetricCard
                    icon={Clock}
                    label="Work hours"
                    value={formatDurationExact(data.workSeconds)}
                    circleClassName="bg-status-new"
                    iconClassName="text-status-new-foreground"
                  />
                  <MetricCard
                    icon={Timer}
                    label="Average time per order"
                    value={
                      data.averageWorkSeconds === null
                        ? '–'
                        : formatDurationExact(data.averageWorkSeconds)
                    }
                    circleClassName="bg-status-new"
                    iconClassName="text-status-new-foreground"
                  />
                </FadeInView>
              ) : (
                <MetricCardsSkeleton />
              )}

              {weekly.data ? (
                <FadeInView>
                  <WeeklyChart bars={weekly.data} />
                </FadeInView>
              ) : (
                <WeeklyChartSkeleton />
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
