import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { orderPriorityLabels } from '@/lib/labels';

import { PRIORITIES, type Priority } from './dashboard-logic';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selected: Priority[];
  onChange: (selected: Priority[]) => void;
};

// Multi-select priority filter for Home (A-71). A tick applies at once; "Done" only closes.
export function PriorityFilterDialog({ open, onOpenChange, selected, onChange }: Props) {
  function toggle(priority: Priority) {
    onChange(
      selected.includes(priority)
        ? selected.filter((p) => p !== priority)
        : [...selected, priority],
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3">
        <DialogHeader>
          <DialogTitle>Filter by priority</DialogTitle>
        </DialogHeader>

        <View>
          {PRIORITIES.map((priority) => {
            const checked = selected.includes(priority);
            return (
              <Pressable
                key={priority}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={orderPriorityLabels[priority]}
                className="min-h-12 flex-row items-center gap-3 active:opacity-70"
                onPress={() => toggle(priority)}>
                {/* The whole row is the touch target; the box only shows the state. */}
                <View pointerEvents="none">
                  <Checkbox checked={checked} className="size-6 rounded-md" onCheckedChange={() => {}} />
                </View>
                <Text className="flex-1 text-base text-navy">{orderPriorityLabels[priority]}</Text>
              </Pressable>
            );
          })}
        </View>

        <DialogFooter className="flex-row gap-3">
          <Button variant="outline" className="h-12 flex-1 rounded-lg" onPress={() => onChange([])}>
            <Text numberOfLines={1}>Clear</Text>
          </Button>
          <Button className="h-12 flex-1 rounded-lg" onPress={() => onOpenChange(false)}>
            <Text numberOfLines={1}>Done</Text>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
