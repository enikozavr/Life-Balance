import Dexie, { type Table } from 'dexie';
import type { Category, WheelAssessment, Goal, GoalProgress, Habit, HabitCompletion, JournalEntry } from '../types/domain';
export class LifeBalanceDB extends Dexie {
  categories!: Table<Category,string>; wheelAssessments!: Table<WheelAssessment,string>; goals!: Table<Goal,string>; goalProgressHistory!: Table<GoalProgress,string>; habits!: Table<Habit,string>; habitCompletions!: Table<HabitCompletion,string>; journalEntries!: Table<JournalEntry,string>; settings!: Table<{key:string;value:unknown},string>; backupHistory!: Table<{id:string;createdAt:string;kind:'internal'|'export';recordCount:number;snapshot?:unknown},string>; schemaMetadata!: Table<{key:string;value:string},string>;
  constructor(){ super('life-balance'); this.version(1).stores({categories:'id, sortOrder, archived',wheelAssessments:'id, assessedAt',goals:'id, status, categoryId, deadline, archived',goalProgressHistory:'id, goalId, changedAt',habits:'id, active, categoryId',habitCompletions:'id, habitId, localDate, &[habitId+localDate]',journalEntries:'id, createdAt, updatedAt, categoryId',settings:'key',backupHistory:'id, createdAt',schemaMetadata:'key'}); }
}
export const db = new LifeBalanceDB();
export const newId = () => crypto.randomUUID();
