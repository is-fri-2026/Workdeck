import type { Database } from './database.types';

// English labels for the database enums (Tech.md 5.3). Typed as Records over the
// generated enums, so a new enum value fails `pnpm typecheck` until it is labeled here.

type Enums = Database['public']['Enums'];

export const orderStatusLabels: Record<Enums['order_status'], string> = {
  new: 'New',
  waiting: 'Waiting',
  scheduled: 'Scheduled',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const orderPriorityLabels: Record<Enums['order_priority'], string> = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
  low: 'Low',
};

export const orderCategoryLabels: Record<Enums['order_category'], string> = {
  service: 'Service',
  installation: 'Installation',
  breakdown: 'Breakdown',
  inspection: 'Inspection',
  administration: 'Administration',
};

export const workStateLabels: Record<Enums['work_state'], string> = {
  not_started: 'Not started',
  working: 'Working',
  on_break: 'On break',
  finished: 'Finished',
};

export const confirmationLabels: Record<Enums['confirmation_state'], string> = {
  pending: 'Needs your response',
  accepted: 'Accepted',
  decline_requested: 'Decline requested',
};

export const roleLabels: Record<Enums['app_role'], string> = {
  system_admin: 'System administrator',
  manager: 'Manager',
  technician: 'Technician',
};
