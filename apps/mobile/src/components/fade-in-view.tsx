import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

type Props = {
  children: ReactNode;
  /** Layout classes for the content. */
  className?: string;
  /** Style of the animated wrapper itself, e.g. `{ flex: 1 }`. */
  style?: StyleProp<ViewStyle>;
};

// Content fade (Design 7). Off when Android's reduce-motion setting is on.
export function FadeInView({ children, className, style }: Props) {
  return (
    <Animated.View
      style={style}
      entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}>
      <View className={className} style={style}>
        {children}
      </View>
    </Animated.View>
  );
}
