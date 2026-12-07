import { Pressable, View } from 'react-native';

import { Checkbox } from '@/components/ui/checkbox';
import { Text } from '@/components/ui/text';

import { ErrorAlert } from './details-states';

type Item = { id: string; label: string; done_at: string | null };

type Props = {
  items: Item[];
  editable: boolean;
  /** Item currently being saved; its row is disabled (no optimistic update, Tech.md 8.3). */
  savingId: string | null;
  error: unknown;
  onToggle: (itemId: string, done: boolean) => void;
};

export function ChecklistSection({ items, editable, savingId, error, onToggle }: Props) {
  const doneCount = items.filter((i) => i.done_at).length;

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text role="heading" aria-level={2} className="text-lg font-semibold text-navy">
          Checklist
        </Text>
        {items.length > 0 ? (
          <Text className="text-sm text-muted-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {doneCount} / {items.length}
          </Text>
        ) : null}
      </View>

      {items.length === 0 ? (
        <Text className="text-sm text-muted-foreground">No checklist for this order.</Text>
      ) : (
        <View className="rounded-xl border border-border bg-card">
          {items.map((item, index) => {
            const done = item.done_at !== null;
            const disabled = !editable || savingId === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done, disabled }}
                accessibilityLabel={item.label}
                disabled={disabled}
                className={`min-h-12 flex-row items-center gap-3 px-4 py-2 ${
                  index > 0 ? 'border-t border-border' : ''
                } ${disabled && !editable ? '' : 'active:opacity-70'}`}
                onPress={() => onToggle(item.id, !done)}>
                {/* The whole row is the touch target; the box only shows the state. */}
                <View pointerEvents="none">
                  <Checkbox
                    checked={done}
                    disabled={disabled}
                    className="size-6 rounded-md"
                    onCheckedChange={() => {}}
                  />
                </View>
                <Text className={`flex-1 text-base ${done ? 'text-muted-foreground' : 'text-navy'}`}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <ErrorAlert error={error} />
    </View>
  );
}
