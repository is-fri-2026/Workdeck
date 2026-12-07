import type { Database } from '@/lib/database.types';

// Which sections and actions the order screen shows (task 003, "Screen states").
// Pure: the app only hides or disables controls; the database makes every decision.

type Enums = Database['public']['Enums'];

export type ScreenStateInput = {
  status: Enums['order_status'];
  confirmation: Enums['confirmation_state'];
  workState: Enums['work_state'];
  correctionsUntil: string | null;
  now: Date;
};

export type ScreenState = {
  /** `cancelled`: info only. `pre_accept`: TEC-2 fields only. `full`: whole screen. */
  view: 'cancelled' | 'pre_accept' | 'full';
  declineRequested: boolean;
  canAccept: boolean;
  canDecline: boolean;
  canStart: boolean;
  /** Start is shown but cannot be pressed yet (A-4). */
  startDisabled: boolean;
  canFinish: boolean;
  /** Pause / Resume button next to the timer. */
  canBreak: boolean;
  checklistEditable: boolean;
  /** Note, photos and signature. */
  fieldsEditable: boolean;
  /** Completed, still inside the correction window (TEC-19). */
  inCorrectionWindow: boolean;
};

const NONE: ScreenState = {
  view: 'full',
  declineRequested: false,
  canAccept: false,
  canDecline: false,
  canStart: false,
  startDisabled: false,
  canFinish: false,
  canBreak: false,
  checklistEditable: false,
  fieldsEditable: false,
  inCorrectionWindow: false,
};

export function deriveScreenState(input: ScreenStateInput): ScreenState {
  const { status, confirmation, workState, correctionsUntil, now } = input;

  if (status === 'cancelled') return { ...NONE, view: 'cancelled' };

  if (confirmation === 'decline_requested') {
    return { ...NONE, view: 'pre_accept', declineRequested: true };
  }

  if (confirmation === 'pending') {
    return {
      ...NONE,
      view: 'pre_accept',
      canAccept: status === 'waiting' || status === 'in_progress',
      canDecline: status === 'waiting',
    };
  }

  // Accepted.
  const notStarted = workState === 'not_started';
  const running = workState === 'working' || workState === 'on_break';
  const inCorrectionWindow =
    status === 'completed' &&
    correctionsUntil !== null &&
    now.getTime() <= new Date(correctionsUntil).getTime();
  const canStart =
    notStarted && (status === 'waiting' || status === 'scheduled' || status === 'in_progress');

  return {
    ...NONE,
    canStart,
    startDisabled: canStart && status === 'waiting',
    canDecline: notStarted && (status === 'waiting' || status === 'scheduled'),
    canFinish: running && status === 'in_progress',
    canBreak: running && status === 'in_progress',
    checklistEditable: !notStarted && status === 'in_progress',
    fieldsEditable: (!notStarted && status === 'in_progress') || inCorrectionWindow,
    inCorrectionWindow,
  };
}
