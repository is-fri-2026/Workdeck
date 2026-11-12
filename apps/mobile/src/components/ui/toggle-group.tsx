import { cn } from '@/lib/utils';
import * as ToggleGroupPrimitive from '@rn-primitives/toggle-group';

// React Native Reusables toggle-group (single-select segmented control).
// The selected segment is styled through `selectedClassName`.

function ToggleGroup({
  className,
  ...props
}: ToggleGroupPrimitive.RootProps & React.RefAttributes<ToggleGroupPrimitive.RootRef>) {
  return (
    <ToggleGroupPrimitive.Root
      className={cn('flex-row items-center gap-1 rounded-xl border border-border bg-muted p-1', className)}
      {...props}
    />
  );
}

function ToggleGroupItem({
  className,
  selectedClassName,
  value,
  ...props
}: ToggleGroupPrimitive.ItemProps &
  React.RefAttributes<ToggleGroupPrimitive.ItemRef> & { selectedClassName?: string }) {
  const root = ToggleGroupPrimitive.useRootContext();
  const selected = ToggleGroupPrimitive.utils.getIsSelected(root.value, value);

  return (
    <ToggleGroupPrimitive.Item
      value={value}
      accessibilityState={{ selected }}
      className={cn(
        'min-h-12 flex-1 items-center justify-center rounded-lg px-3 active:opacity-80',
        selected && selectedClassName,
        className,
      )}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };
