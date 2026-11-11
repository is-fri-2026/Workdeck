import { FileX, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { rpcErrorMessage } from '@/lib/errors';

export function DetailsSkeleton() {
  return (
    <View className="gap-3 p-4" accessibilityLabel="Loading work order">
      <Card className="gap-3 rounded-xl p-4">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-6 w-1/3" />
      </Card>
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </View>
  );
}

export function DetailsError({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="items-center gap-4 px-6 py-12">
      <Icon as={TriangleAlert} size={32} className="text-subtle-foreground" />
      <Text className="text-center text-base text-navy">{"We couldn't load this work order."}</Text>
      <Button className="h-12 rounded-lg px-8" onPress={onRetry}>
        <Text className="text-base font-semibold">Try again</Text>
      </Button>
    </View>
  );
}

export function DetailsNotFound({ onBack }: { onBack: () => void }) {
  return (
    <View className="items-center gap-4 px-6 py-12">
      <Icon as={FileX} size={32} className="text-subtle-foreground" />
      <Text className="text-center text-base text-navy">{"This work order isn't available."}</Text>
      <Button variant="outline" className="h-12 rounded-lg px-8" onPress={onBack}>
        <Text className="text-base font-semibold">Back</Text>
      </Button>
    </View>
  );
}

/** Inline mutation error, shown next to the action that failed. Renders nothing without an error. */
export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Alert icon={TriangleAlert} variant="destructive">
      <AlertDescription>{rpcErrorMessage(error)}</AlertDescription>
    </Alert>
  );
}
