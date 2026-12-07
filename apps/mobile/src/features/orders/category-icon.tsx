import { Drill, FileText, Gauge, TriangleAlert, Wrench, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Database } from '@/lib/database.types';
import { orderCategoryLabels } from '@/lib/labels';

type Category = Database['public']['Enums']['order_category'];

const categoryIcons: Record<Category, LucideIcon> = {
  service: Wrench,
  installation: Drill,
  breakdown: TriangleAlert,
  inspection: Gauge,
  administration: FileText,
};

// Full class strings so Tailwind can see them (Design 2.4).
const categoryClasses: Record<Category, { bg: string; text: string }> = {
  service: { bg: 'bg-category-service', text: 'text-category-service-foreground' },
  installation: { bg: 'bg-category-installation', text: 'text-category-installation-foreground' },
  breakdown: { bg: 'bg-category-breakdown', text: 'text-category-breakdown-foreground' },
  inspection: { bg: 'bg-category-inspection', text: 'text-category-inspection-foreground' },
  administration: {
    bg: 'bg-category-administration',
    text: 'text-category-administration-foreground',
  },
};

// The client's initials on a tile in the category color (Home card). A name without letters or
// digits has no initials, so the tile shows the category icon instead of staying empty.
export function ClientInitialsTile({
  category,
  initials,
}: {
  category: Category;
  initials: string;
}) {
  const c = categoryClasses[category];
  return (
    // Decorative: the card already reads the client name.
    <View
      importantForAccessibility="no-hide-descendants"
      className={`size-12 items-center justify-center rounded-lg ${c.bg}`}>
      {initials ? (
        // The tile is a fixed 48 dp square, so two wide letters ("WM") must still fit at the
        // largest font size: the text stops growing at 1.3×, and the tile is hidden from TalkBack.
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          className={`text-base font-bold ${c.text}`}>
          {initials}
        </Text>
      ) : (
        <Icon as={categoryIcons[category]} size={24} className={c.text} />
      )}
    </View>
  );
}

// The category icon alone, in the category color, so the category stays visible next to a title.
export function CategoryGlyph({ category }: { category: Category }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${orderCategoryLabels[category]} category`}>
      <Icon as={categoryIcons[category]} size={14} className={categoryClasses[category].text} />
    </View>
  );
}

// Labelled category badge (icon + text) for the order details card (Design 2.4).
export function CategoryBadge({ category }: { category: Category }) {
  const c = categoryClasses[category];
  return (
    <Badge variant="outline" className={`border-transparent ${c.bg}`}>
      <Icon as={categoryIcons[category]} size={12} className={c.text} />
      <Text className={`text-xs font-semibold ${c.text}`}>{orderCategoryLabels[category]}</Text>
    </Badge>
  );
}
