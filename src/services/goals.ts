import type { Goal, GoalProgress } from '../types/domain';
import { db, newId } from '../database/db';

export async function setGoalProgress(goal: Goal, progress: number, note = '') {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  const status = value === 100 ? 'completed' : value > 0 ? 'in-progress' : 'planned';
  const changedAt = new Date().toISOString();
  await db.transaction('rw', db.goals, db.goalProgressHistory, async () => {
    await db.goals.update(goal.id, { progress: value, status });
    await db.goalProgressHistory.add({ id: newId(), goalId: goal.id, progress: value, changedAt, note, kind: 'progress' } satisfies GoalProgress);
    if (status !== goal.status) {
      await db.goalProgressHistory.add({ id: newId(), goalId: goal.id, progress: value, changedAt, note: `Статус змінено: ${goal.status} → ${status}`, kind: 'status-change', previousStatus: goal.status, newStatus: status } satisfies GoalProgress);
    }
  });
}

export function goalDailyStats(goal: Goal, history: GoalProgress[], today: string) {
  const start = goal.startDate ?? goal.createdAt.slice(0, 10);
  const end = goal.deadline;
  const lastDay = end ?? today;
  const totalDays = start <= lastDay
    ? Math.floor((new Date(`${lastDay}T12:00:00`).getTime() - new Date(`${start}T12:00:00`).getTime()) / 86400000) + 1
    : 0;
  const checkins = history.filter(item =>
    item.goalId === goal.id &&
    item.kind === 'daily-checkin' &&
    !!item.date &&
    item.date >= start &&
    (!end || item.date <= end) &&
    item.date <= today
  );
  const completedDates = new Set(checkins.map(item => item.date));
  return {
    doneToday: completedDates.has(today),
    inRange: today >= start && (!end || today <= end),
    startDate: start,
    endDate: end,
    completedDays: completedDates.size,
    totalDays,
    rate: totalDays ? Math.round(completedDates.size / totalDays * 100) : 0,
    todayRecord: checkins.find(item => item.date === today)
  };
}
export async function toggleGoalDailyCompletion(goal: Goal, today: string) {
  const records = await db.goalProgressHistory.where('goalId').equals(goal.id).toArray();
  const existing = records.find(item => item.kind === 'daily-checkin' && item.date === today);
  if (existing) {
    await db.goalProgressHistory.delete(existing.id);
    return false;
  }
  await db.goalProgressHistory.add({
    id: newId(),
    goalId: goal.id,
    progress: goal.progress,
    changedAt: new Date().toISOString(),
    note: 'Щоденне виконання',
    kind: 'daily-checkin',
    date: today
  });
  return true;
}
