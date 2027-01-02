import type { Habit, HabitCompletion } from '../types/domain';
import { db, newId } from '../database/db';
export function localDateKey(date = new Date()): string {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export function isHabitScheduled(habit: Habit, date: Date): boolean {
  const key = localDateKey(date);
  if (key < habit.startDate) return false;
  const weekday = date.getDay();
  switch (habit.frequency) {
    case 'daily': return true;
    case 'weekdays': return weekday >= 1 && weekday <= 5;
    case 'several-weekly': return habit.weekdays.length ? habit.weekdays.includes(weekday) : [1, 3, 5].includes(weekday);
    case 'weekly': return habit.weekdays.length ? habit.weekdays.includes(weekday) : weekday === 1;
    case 'monthly': return date.getDate() === Number(habit.startDate.slice(-2));
  }
}
export function habitStats(habit: Habit, completions: HabitCompletion[], today = new Date()) {
  const byDate = new Map(completions.filter(x => x.habitId === habit.id).map(x => [x.localDate, x.completed]));
  const start = new Date(`${habit.startDate}T12:00:00`), end = new Date(`${localDateKey(today)}T12:00:00`);
  let scheduled = 0, done = 0, streak = 0, longest = 0, run = 0;
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    if (!isHabitScheduled(habit, cursor)) continue;
    const dateKey = localDateKey(cursor);
    const completed = byDate.get(dateKey) === true;
    // An unfinished habit scheduled for today is still pending, not a miss.
    if (dateKey === localDateKey(today) && !completed) continue;
    scheduled++;
    if (completed) { done++; run++; longest = Math.max(longest, run); } else run = 0;
  }
  const todayKey = localDateKey(today);
  for (const cursor = new Date(end); cursor >= start; cursor.setDate(cursor.getDate() - 1)) {
    if (!isHabitScheduled(habit, cursor)) continue;
    const key = localDateKey(cursor);
    if (byDate.get(key) === true) streak++;
    else if (key === todayKey) continue;
    else break;
  }
  return { scheduled, done, rate: scheduled ? Math.round(done / scheduled * 100) : 0, streak, longest };
}
export async function setHabitCompletion(habitId: string, localDate: string, completed: boolean) {
  await db.transaction('rw', db.habitCompletions, async () => {
    const existing = await db.habitCompletions.where('[habitId+localDate]').equals([habitId, localDate]).first();
    if (completed) await db.habitCompletions.put({ id: existing?.id ?? newId(), habitId, localDate, completed: true, updatedAt: new Date().toISOString() });
    else if (existing) await db.habitCompletions.delete(existing.id);
  });
}
