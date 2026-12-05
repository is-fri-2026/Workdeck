import { useNetInfo } from '@react-native-community/netinfo';
import { WifiOff } from 'lucide-react-native';
import { View } from 'react-native';

import { BrandText } from '@/components/brand-text';
import { Logo } from '@/components/logo';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

// Full-screen message while the device is offline (TEC-15, AC-15, Design.md 5.8).
export function OfflineScreen() {
  const { isConnected, isInternetReachable } = useNetInfo();
  const offline = isConnected === false || isInternetReachable === false;
  if (!offline) return null;

  return (
    <View
      accessibilityLiveRegion="polite"
      className="absolute inset-0 z-50 items-center justify-center gap-3 bg-background px-8">
      <Logo size={64} />
      <Icon as={WifiOff} size={24} className="text-muted-foreground" />
      <Text className="text-center text-lg font-semibold text-navy">No internet connection</Text>
      <Text className="text-center text-sm text-muted-foreground">
        <BrandText>
          Workdeck needs an internet connection. Connect to Wi-Fi or mobile data to continue.
        </BrandText>
      </Text>
    </View>
  );
}
