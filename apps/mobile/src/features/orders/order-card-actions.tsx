import { ClipboardList, Navigation } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Database } from '@/lib/database.types';

type Status = Database['public']['Enums']['order_status'];

type Props = {
  status: Status;
  onShowRoute: () => void;
  onOpenDetails: () => void;
  // Calendar cards are narrower than Home cards, so they stack the buttons.
  stacked?: boolean;
};

// The actions an expanded order card shows on Home (task 002) and Calendar (task 004).
export function OrderCardActions({ status, onShowRoute, onOpenDetails, stacked = false }: Props) {
  const buttonClass = stacked ? 'h-12 rounded-lg' : 'h-12 flex-1 rounded-lg';

  return (
    <View className={stacked ? 'gap-2' : 'flex-row gap-3'}>
      {status !== 'completed' ? (
        <Button className={buttonClass} onPress={onShowRoute}>
          <Icon as={Navigation} size={18} className="text-primary-foreground" />
          <Text className="text-base font-semibold">Show route</Text>
        </Button>
      ) : null}
      <Button variant="outline" className={buttonClass} onPress={onOpenDetails}>
        <Icon as={ClipboardList} size={18} className="text-navy" />
        <Text className="text-base font-semibold">Task details</Text>
      </Button>
    </View>
  );
}
