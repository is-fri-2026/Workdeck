import { CircleAlert } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

// Field plus its error line. The icon keeps the error from relying on color alone.
export function FieldError({ message, children }: { message?: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      {children}
      {message ? (
        <View className="flex-row items-center gap-1.5 px-1">
          <Icon as={CircleAlert} size={14} className="text-destructive" />
          <Text className="text-xs text-destructive">{message}</Text>
        </View>
      ) : null}
    </View>
  );
}
