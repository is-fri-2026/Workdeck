import { cssInterop } from 'nativewind';
import type { ComponentProps } from 'react';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

// NativeWind classes for the library's scroll view, the same way as `ui/icon.tsx`.
cssInterop(KeyboardAwareScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});

// Space between the focused field and the top of the keyboard (Design 5.3).
const FIELD_GAP = 24;

/**
 * The scroll view of the form screens (task 008, F32). As the keyboard opens, and when focus
 * moves to another field, it scrolls so the focused field sits 24 dp above the keyboard.
 * Android is edge-to-edge, so the window never resizes for the keyboard; `KeyboardProvider`
 * in `app/_layout.tsx` reports its position instead.
 */
export function KeyboardAwareScroll(props: ComponentProps<typeof KeyboardAwareScrollView>) {
  return (
    <KeyboardAwareScrollView
      bottomOffset={FIELD_GAP}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      {...props}
    />
  );
}
