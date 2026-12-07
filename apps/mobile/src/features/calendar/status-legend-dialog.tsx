import { View } from 'react-native';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/features/orders/order-badges';
import type { Database } from '@/lib/database.types';

type Status = Database['public']['Enums']['order_status'];

// The statuses a technician meets on the Calendar (A-73). Meanings follow PRD 6.2.
const LEGEND: { status: Status; meaning: string }[] = [
  { status: 'waiting', meaning: 'Someone on the order still has to accept it.' },
  { status: 'scheduled', meaning: "Everyone has accepted. Work hasn't started yet." },
  { status: 'in_progress', meaning: 'Someone has pressed Start. Work is underway.' },
  { status: 'completed', meaning: 'All technicians have finished and the order is signed off.' },
];

export function StatusLegendDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4">
        <DialogHeader>
          <DialogTitle>What the statuses mean</DialogTitle>
        </DialogHeader>

        <View className="gap-3">
          {LEGEND.map(({ status, meaning }) => (
            <View key={status} className="items-start gap-1">
              <StatusBadge status={status} />
              <Text className="text-sm text-navy">{meaning}</Text>
            </View>
          ))}
        </View>

        <Text className="text-xs text-muted-foreground">
          The status is for the whole order. Your own progress is on the order details screen.
        </Text>
      </DialogContent>
    </Dialog>
  );
}
