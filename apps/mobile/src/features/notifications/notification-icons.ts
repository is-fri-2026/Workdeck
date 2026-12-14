import type { LucideIcon } from 'lucide-react-native';
import {
  CircleAlert,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  ClipboardPlus,
  MessageSquareWarning,
  PencilLine,
} from 'lucide-react-native';

import type { Enums } from '@/lib/database.types';

// A Record, so a new notification type fails typecheck until it has an icon.
export const notificationIcons: Record<Enums<'notification_type'>, LucideIcon> = {
  order_assigned: ClipboardPlus,
  order_edited: PencilLine,
  order_cancelled: CircleX,
  decline_approved: CircleCheck,
  decline_rejected: CircleAlert,
  decline_requested: MessageSquareWarning, // sent to managers only
  order_completed: ClipboardCheck, // sent to managers only (A-85)
};
