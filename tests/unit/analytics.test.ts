import { describe, expect, it } from 'vitest';
import { habitOverview } from '../../src/services/analytics';
import type { Habit, HabitCompletion } from '../../src/types/domain';

describe('habitOverview', () => {
  it('limits completion rate to the selected rolling period', () => {
    const habits: Habit[] = [{
      id: 'h1', title: 'Daily', description: '', categoryId: null,
      startDate: '2026-12-01', frequency: 'daily', weekdays: [],
      active: true, reminderTime: null
    }];
    const completions: HabitCompletion[] = [
      { id: 'c1', habitId: 'h1', localDate: '2026-12-01', completed: true, updatedAt: '' },
      { id: 'c2', habitId: 'h1', localDate: '2027-01-01', completed: true, updatedAt: '' }
    ];
    const result = habitOverview(habits, completions, new Date(2027, 0, 2, 12), 'week');
    expect(result).toEqual({ activeCount: 1, scheduled: 7, done: 1, rate: 14 });
  });
});
