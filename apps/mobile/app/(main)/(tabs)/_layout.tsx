import { Tabs } from 'expo-router';
import { CalendarDays, ChartColumn, House, User, type LucideIcon } from 'lucide-react-native';
import { Animated, Easing, type ColorValue } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { colors } from '@/lib/colors';

function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon color={String(color)} size={size} />;
  };
}

// Without a visible label, the tab bar gives Android no accessible name, so TalkBack would read
// only "tab". The explicit label keeps "Home", "Calendar" and so on.
function tabOptions(title: string, Icon: LucideIcon) {
  return { title, tabBarAccessibilityLabel: title, tabBarIcon: tabIcon(Icon) };
}

const HOME_TAB = tabOptions('Home', House);
const CALENDAR_TAB = tabOptions('Calendar', CalendarDays);
const STATISTICS_TAB = tabOptions('Statistics', ChartColumn);
const PROFILE_TAB = tabOptions('Profile', User);

// Tab fade (Design 7). The focused tab is drawn on top of the old one. It fades in over the first
// half of the 400 ms transition while the old tab stays fully visible, and the old tab fades out
// underneath it in the second half. So the visible fade lasts about 200 ms, and the screen never
// dims through the background as it does with the library's plain cross-fade.
const TAB_FADE_SPEC = {
  animation: 'timing' as const,
  config: { duration: 400, easing: Easing.linear },
};

function tabFade({ current }: { current: { progress: Animated.AnimatedInterpolation<number> } }) {
  return {
    sceneStyle: {
      opacity: current.progress.interpolate({
        inputRange: [-1, -0.5, 0, 0.5, 1],
        outputRange: [0, 1, 1, 1, 0],
        easing: Easing.inOut(Easing.ease),
      }),
    },
  };
}

export default function TabsLayout() {
  // The tab fade runs in JavaScript's Animated, which ignores Android's setting, so check it here.
  const reduceMotion = useReducedMotion();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : 'fade',
        ...(reduceMotion ? {} : { transitionSpec: TAB_FADE_SPEC, sceneStyleInterpolator: tabFade }),
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.borderSubtle,
          minHeight: 56,
        },
        // Icons only (F34, Design 5.10). The tab names stay for screen readers, see tabOptions.
        tabBarShowLabel: false,
      }}>
      <Tabs.Screen name="home" options={HOME_TAB} />
      <Tabs.Screen name="calendar" options={CALENDAR_TAB} />
      <Tabs.Screen name="statistics" options={STATISTICS_TAB} />
      <Tabs.Screen name="profile" options={PROFILE_TAB} />
    </Tabs>
  );
}
