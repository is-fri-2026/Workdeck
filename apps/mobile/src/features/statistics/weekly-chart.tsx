import { useState } from 'react';
import { View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/colors';

import type { WeeklyBar } from './statistics-logic';

const CHART_HEIGHT = 160;
const Y_AXIS_WIDTH = 28;
const CARD_PADDING = 32; // p-4 on both sides

export function WeeklyChart({ bars }: { bars: WeeklyBar[] }) {
  const [cardWidth, setCardWidth] = useState(0);

  const summary = bars.map((bar) => `week of ${bar.label}: ${bar.value}`).join(', ');
  const chartWidth = Math.max(0, cardWidth - CARD_PADDING - Y_AXIS_WIDTH);
  const slot = bars.length > 0 ? chartWidth / bars.length : 0;
  const barWidth = Math.max(16, Math.min(32, slot * 0.5));
  const maxValue = Math.max(4, ...bars.map((bar) => bar.value));

  const data = bars.map((bar) => ({
    value: bar.value,
    label: bar.label,
    frontColor: bar.isCurrent ? colors.brand : colors.brandFaded,
    topLabelComponent: () => (
      <Text className="mb-1 text-xs font-semibold text-navy" style={{ fontVariant: ['tabular-nums'] }}>
        {bar.value}
      </Text>
    ),
  }));

  return (
    <Card
      className="gap-3 rounded-xl p-4"
      onLayout={(event) => setCardWidth(event.nativeEvent.layout.width)}>
      <Text role="heading" className="text-base font-semibold text-navy">
        Completed orders by week
      </Text>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Completed orders by week. ${summary}`}
        importantForAccessibility="no-hide-descendants">
        {chartWidth > 0 ? (
          <BarChart
            data={data}
            width={chartWidth}
            height={CHART_HEIGHT}
            barWidth={barWidth}
            spacing={Math.max(8, slot - barWidth)}
            initialSpacing={Math.max(4, (slot - barWidth) / 2)}
            endSpacing={0}
            maxValue={maxValue}
            noOfSections={4}
            stepValue={maxValue / 4}
            barBorderTopLeftRadius={6}
            barBorderTopRightRadius={6}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.borderSubtle}
            rulesColor={colors.borderSubtle}
            rulesType="solid"
            yAxisLabelWidth={Y_AXIS_WIDTH}
            yAxisTextStyle={{ color: colors.textSecondary, fontSize: 12 }}
            xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 12 }}
            hideOrigin
            disableScroll
            isAnimated={false}
          />
        ) : null}
      </View>
    </Card>
  );
}
