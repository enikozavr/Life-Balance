import type { Habit, HabitCompletion, WheelAssessment, Goal } from '../types/domain';
import { habitStats } from './habits';
export type AnalyticsPeriod = 'week' | 'month' | 'quarter' | 'year' | 'all';
export function periodStart(period: AnalyticsPeriod, now = new Date()): Date | null {
  if (period === 'all') return null;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'week') start.setDate(start.getDate() - 6);
  if (period === 'month') start.setDate(start.getDate() - 29);
  if (period === 'quarter') start.setDate(start.getDate() - 89);
  if (period === 'year') start.setDate(start.getDate() - 364);
  return start;
}
export function filterAssessments(assessments: WheelAssessment[], period: AnalyticsPeriod, now = new Date()) {
  const start = periodStart(period, now);
  return assessments.filter(item => !start || new Date(item.assessedAt) >= start).slice().sort((a, b) => a.assessedAt.localeCompare(b.assessedAt));
}
export function habitOverview(habits: Habit[], completions: HabitCompletion[], now = new Date()) {
  const active = habits.filter(habit => habit.active);
  const stats = active.map(habit => habitStats(habit, completions, now));
  const scheduled = stats.reduce((sum, item) => sum + item.scheduled, 0);
  const done = stats.reduce((sum, item) => sum + item.done, 0);
  return { activeCount: active.length, scheduled, done, rate: scheduled ? Math.round(done / scheduled * 100) : 0 };
}
export function goalOverview(goals: Goal[]) {
  const active = goals.filter(goal => !goal.archived && !['completed', 'cancelled'].includes(goal.status));
  const completed = goals.filter(goal => !goal.archived && goal.status === 'completed');
  const averageProgress = active.length ? Math.round(active.reduce((sum, goal) => sum + goal.progress, 0) / active.length) : 0;
  return { active: active.length, completed: completed.length, averageProgress };
}
