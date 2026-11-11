import { Tabs } from 'expo-router';
import { CalendarDays, ChartColumn, House, User, type LucideIcon } from 'lucide-react-native';
import type { ColorValue } from 'react-native';

import { colors } from '@/lib/colors';

function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon color={String(color)} size={size} />;
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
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
