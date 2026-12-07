import { useSyncExternalStore, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Navy header of the tabs, all the same height (Design 5.10). Home, Calendar and Statistics
// report the height of their own content, and every header uses the tallest one as its minimum.
// So they match at any font or display size, and nothing is clipped: a header whose own content
// is taller simply grows. Profile only follows the height (`follow`): it never reports, so it
// can't make the other tabs taller.
// Every header starts with BrandBar and puts its heading 16 dp below it, so the bar and the
// heading sit at the same place on every tab.
//
// The tallest height lives for the whole JS session and never shrinks, so a header can't jump
// back and forth while tabs mount. A smaller font size takes effect at the next app start.
let tallest = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getTallest() {
  return tallest;
}

function reportHeight(event: LayoutChangeEvent) {
  const height = Math.ceil(event.nativeEvent.layout.height);
  if (height <= tallest) return;
  tallest = height;
  listeners.forEach((listener) => listener());
}

export function TabHeader({ children, follow = false }: { children: ReactNode; follow?: boolean }) {
  const insets = useSafeAreaInsets();
  const minHeight = useSyncExternalStore(subscribe, getTallest);

  return (
    <View className="bg-navy px-4 pb-5" style={{ paddingTop: insets.top + 8 }}>
      <View style={{ minHeight }}>
        {/* Measured inside the minimum, so the reported value is the content's own height. */}
        <View onLayout={follow ? undefined : reportHeight}>{children}</View>
      </View>
    </View>
  );
}
