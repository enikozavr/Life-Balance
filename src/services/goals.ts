import type { Goal, GoalProgress } from '../types/domain';
import { db, newId } from '../database/db';

export async function setGoalProgress(goal: Goal, progress: number, note = '') {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  const status = value === 100 ? 'completed' : value > 0 ? 'in-progress' : 'planned';
  await db.transaction('rw', db.goals, db.goalProgressHistory, async () => {
    await db.goals.update(goal.id, { progress: value, status });
    await db.goalProgressHistory.add({ id: newId(), goalId: goal.id, progress: value, changedAt: new Date().toISOString(), note } satisfies GoalProgress);
  });
}
