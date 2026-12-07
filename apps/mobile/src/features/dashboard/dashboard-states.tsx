import { ClipboardList, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { errorMessages } from '@/lib/errors';

export function OrdersSkeleton() {
  return (
    <View className="gap-3" accessibilityLabel="Loading work orders">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="flex-row gap-3 rounded-xl p-3">
          <Skeleton className="size-12 rounded-lg" />
          <View className="flex-1 gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-5 w-1/3" />
          </View>
        </Card>
      ))}
    </View>
  );
}

export function OrdersEmpty({
  message = 'No work orders today',
  icon = ClipboardList,
  children,
}: {
  message?: string;
  icon?: LucideIcon;
  /** An action under the message, e.g. "Clear filter". */
  children?: ReactNode;
}) {
  return (
    <View className="items-center gap-2 px-6 py-12">
      <Icon as={icon} size={32} className="text-subtle-foreground" />
      <Text className="text-center text-base font-semibold text-navy">{message}</Text>
      {children}
    </View>
  );
}

export function OrdersError({
  onRetry,
  message = errorMessages.ordersLoadFailed,
}: {
  onRetry: () => void;
  message?: string;
}) {
  return (
    <View className="items-center gap-4 px-6 py-12">
      <Icon as={TriangleAlert} size={32} className="text-subtle-foreground" />
      <Text className="text-center text-base text-navy">{message}</Text>
      <Button className="h-12 rounded-lg px-8" onPress={onRetry}>
        <Text>Try again</Text>
      </Button>
    </View>
  );
}
