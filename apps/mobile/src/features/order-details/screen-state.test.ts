import { describe, expect, it } from 'vitest';

import { deriveScreenState, type ScreenStateInput } from './screen-state';

const now = new Date('2026-11-11T12:00:00Z');
const base: ScreenStateInput = {
  status: 'scheduled',
  confirmation: 'accepted',
  workState: 'not_started',
  correctionsUntil: null,
  now,
};
const state = (patch: Partial<ScreenStateInput>) => deriveScreenState({ ...base, ...patch });

describe('deriveScreenState', () => {
  it('Start availability across Waiting / Scheduled / In progress / pending / declined', () => {
    expect(state({ status: 'waiting' })).toMatchObject({ canStart: true, startDisabled: true });
    expect(state({ status: 'scheduled' })).toMatchObject({
      canStart: true,
      startDisabled: false,
      canDecline: true,
    });
    expect(state({ status: 'in_progress' })).toMatchObject({
      canStart: true,
      startDisabled: false,
      canDecline: false,
    });
    expect(state({ confirmation: 'pending', status: 'waiting' })).toMatchObject({
      view: 'pre_accept',
      canStart: false,
      canAccept: true,
      canDecline: true,
    });
    expect(state({ confirmation: 'decline_requested' })).toMatchObject({
      view: 'pre_accept',
      declineRequested: true,
      canStart: false,
      canAccept: false,
    });
  });

  it('edit permissions across working, finished, and Completed inside/after the window', () => {
    expect(state({ status: 'in_progress', workState: 'not_started' })).toMatchObject({
      checklistEditable: false,
      fieldsEditable: false,
    });
    expect(state({ status: 'in_progress', workState: 'working' })).toMatchObject({
      checklistEditable: true,
      fieldsEditable: true,
      canFinish: true,
      canBreak: true,
    });
    expect(state({ status: 'in_progress', workState: 'finished' })).toMatchObject({
      checklistEditable: true,
      fieldsEditable: true,
      canFinish: false,
    });
    const completed = { status: 'completed', workState: 'finished' } as const;
    expect(state({ ...completed, correctionsUntil: '2026-11-11T12:30:00Z' })).toMatchObject({
      checklistEditable: false,
      fieldsEditable: true,
      inCorrectionWindow: true,
    });
    expect(state({ ...completed, correctionsUntil: '2026-11-11T11:30:00Z' })).toMatchObject({
      fieldsEditable: false,
      inCorrectionWindow: false,
    });
  });
});
