import { ArrowUp, TriangleAlert } from 'lucide-react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Database } from '@/lib/database.types';
import { orderPriorityLabels, orderStatusLabels, workStateLabels } from '@/lib/labels';

type Status = Database['public']['Enums']['order_status'];
type Priority = Database['public']['Enums']['order_priority'];
type WorkState = Database['public']['Enums']['work_state'];

// Full class strings so Tailwind can see them (Design 2.2, 2.3).
const statusClasses: Record<Status, { bg: string; text: string }> = {
  new: { bg: 'bg-status-new', text: 'text-status-new-foreground' },
  waiting: { bg: 'bg-status-waiting', text: 'text-status-waiting-foreground' },
  scheduled: { bg: 'bg-status-scheduled', text: 'text-status-scheduled-foreground' },
  in_progress: { bg: 'bg-status-in-progress', text: 'text-status-in-progress-foreground' },
  completed: { bg: 'bg-status-completed', text: 'text-status-completed-foreground' },
  cancelled: { bg: 'bg-status-cancelled', text: 'text-status-cancelled-foreground' },
};

const priorityClasses: Record<Priority, { bg: string; text: string }> = {
  urgent: { bg: 'bg-priority-urgent', text: 'text-priority-urgent-foreground' },
  high: { bg: 'bg-priority-high', text: 'text-priority-high-foreground' },
  normal: { bg: 'bg-priority-normal', text: 'text-priority-normal-foreground' },
  low: { bg: 'bg-priority-low', text: 'text-priority-low-foreground' },
};

// Card fill and border for an urgent order that still needs work (Design 5.9).
export function urgentCardClass(priority: Priority, status: Status): string | undefined {
  return priority === 'urgent' && status !== 'completed'
    ? 'bg-priority-urgent border-priority-urgent-foreground'
    : undefined;
}

export function StatusBadge({ status }: { status: Status }) {
  const c = statusClasses[status];
  return (
    <Badge variant="outline" className={`border-transparent ${c.bg}`}>
      <Text className={`text-xs font-semibold ${c.text}`}>{orderStatusLabels[status]}</Text>
    </Badge>
  );
}

// Home shows Urgent and High only (task 002, decision 6). Order details passes `showAll`
// so Normal and Low are labelled too (task 003).
export function PriorityBadge({
  priority,
  showAll = false,
}: {
  priority: Priority;
  showAll?: boolean;
}) {
  const highlighted = priority === 'urgent' || priority === 'high';
  if (!highlighted && !showAll) return null;
  const c = priorityClasses[priority];
  return (
    <Badge variant="outline" className={`border-transparent ${c.bg}`}>
      {highlighted ? (
        <Icon
          as={priority === 'urgent' ? TriangleAlert : ArrowUp}
          size={12}
          className={c.text}
        />
      ) : null}
      <Text className={`text-xs font-semibold ${c.text}`}>{orderPriorityLabels[priority]}</Text>
    </Badge>
  );
}

// My confirmation is still pending: uses the Waiting colors (Design 5.7).
export function NeedsResponseBadge() {
  return (
    <Badge variant="outline" className="border-transparent bg-status-waiting">
      <Text className="text-xs font-semibold text-status-waiting-foreground">
        Needs your response
      </Text>
    </Badge>
  );
}

// Technician work state (Design 5.7): reuses the status colors and always carries its label.
const workStateClasses: Record<WorkState, { bg: string; text: string }> = {
  not_started: { bg: 'bg-status-new', text: 'text-status-new-foreground' },
  working: { bg: 'bg-status-in-progress', text: 'text-status-in-progress-foreground' },
  on_break: { bg: 'bg-status-waiting', text: 'text-status-waiting-foreground' },
  finished: { bg: 'bg-status-completed', text: 'text-status-completed-foreground' },
};

export function WorkStateBadge({ state }: { state: WorkState }) {
  const c = workStateClasses[state];
  return (
    <Badge variant="outline" className={`border-transparent ${c.bg}`}>
      <Text className={`text-xs font-semibold ${c.text}`}>{workStateLabels[state]}</Text>
    </Badge>
  );
}
