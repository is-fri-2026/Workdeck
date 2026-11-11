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

export function CategoryIcon({ category }: { category: Category }) {
  const c = categoryClasses[category];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${orderCategoryLabels[category]} category`}
      className={`size-12 items-center justify-center rounded-lg ${c.bg}`}>
      <Icon as={categoryIcons[category]} size={24} className={c.text} />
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
