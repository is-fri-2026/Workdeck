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
        tabBarLabelStyle: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },
      }}>
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: tabIcon(House) }} />
      <Tabs.Screen
        name="calendar"
        options={{ title: 'Calendar', tabBarIcon: tabIcon(CalendarDays) }}
      />
      <Tabs.Screen
        name="statistics"
        options={{ title: 'Statistics', tabBarIcon: tabIcon(ChartColumn) }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon(User) }} />
    </Tabs>
  );
}
