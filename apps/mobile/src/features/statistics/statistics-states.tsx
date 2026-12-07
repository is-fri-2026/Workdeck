import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function MetricCardsSkeleton() {
  return (
    <View className="gap-3" accessibilityLabel="Loading statistics">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="flex-row items-center gap-4 rounded-xl p-4">
          <Skeleton className="size-12 rounded-full" />
          <View className="flex-1 gap-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-6 w-1/2" />
          </View>
        </Card>
      ))}
    </View>
  );
}

export function WeeklyChartSkeleton() {
  return (
    <Card className="gap-3 rounded-xl p-4" accessibilityLabel="Loading chart">
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-40 w-full" />
    </Card>
  );
}
