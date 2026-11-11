import type { LucideIcon } from 'lucide-react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { forwardRef, useState, type ComponentRef } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type IconInputProps = TextInputProps & {
  icon: LucideIcon;
  invalid?: boolean;
  // Adds the show/hide toggle and controls secureTextEntry.
  passwordToggle?: boolean;
};

// Text field with a leading icon and an optional show/hide toggle. Composes the
// RNR Input (Design.md 5.3: 48 dp touch height, muted icons, red border on error).
export const IconInput = forwardRef<ComponentRef<typeof TextInput>, IconInputProps>(function IconInput(
  { icon, invalid, passwordToggle, className, ...props },
  ref,
) {
  const [hidden, setHidden] = useState(true);

  return (
    <View className="relative w-full justify-center">
      <View className="absolute left-3.5 z-10" pointerEvents="none">
        <Icon as={icon} size={20} className="text-muted-foreground" />
      </View>
      <Input
        // RNR Input types its ref against a different TextInput instance type.
        ref={ref as never}
        placeholderTextColor="#94A3B8"
        aria-invalid={invalid}
        secureTextEntry={passwordToggle ? hidden : props.secureTextEntry}
        className={cn(
          'h-12 rounded-lg bg-card pl-11 text-sm sm:h-12',
          passwordToggle && 'pr-12',
          invalid && 'border-destructive',
          className,
        )}
        {...props}
      />
      {passwordToggle ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          onPress={() => setHidden((h) => !h)}
          hitSlop={4}
          className="absolute right-0 h-12 w-12 items-center justify-center">
          <Icon as={hidden ? Eye : EyeOff} size={20} className="text-muted-foreground" />
        </Pressable>
      ) : null}
    </View>
  );
});
