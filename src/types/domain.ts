export type UUID = string;
export interface Category { id: UUID; name: string; description: string; color: string; sortOrder: number; archived: boolean; createdAt: string; updatedAt: string }
export interface AssessmentValue { categoryId: UUID; categoryName: string; score: number; comment: string }
export interface WheelAssessment { id: UUID; assessedAt: string; values: AssessmentValue[]; average: number; balance: number; highest: number; lowest: number; spread: number; schemaVersion: number }
export type GoalStatus = 'planned'|'in-progress'|'completed'|'paused'|'cancelled';
export type Priority = 'low'|'medium'|'high';
export interface GoalReminder { enabled: boolean; frequency: 'daily'|'weekdays'|'weekly'|'monthly'; time: string; weekdays: number[]; dayOfMonth: number }
export interface Goal { id: UUID; startDate?: string; title: string; description: string; categoryId: UUID|null; createdAt: string; deadline: string|null; priority: Priority; status: GoalStatus; progress: number; archived: boolean; reminder?: GoalReminder }
export interface GoalProgress { id: UUID; goalId: UUID; progress: number; changedAt: string; note: string; kind?: 'progress'|'daily-checkin'|'status-change'|'deadline-change'; date?: string; previousDeadline?: string|null; newDeadline?: string|null; previousStatus?: GoalStatus; newStatus?: GoalStatus }
export type HabitFrequency = 'daily'|'several-weekly'|'weekdays'|'weekly'|'monthly';
export interface Habit { id: UUID; title: string; description: string; categoryId: UUID|null; startDate: string; frequency: HabitFrequency; weekdays: number[]; active: boolean; reminderTime: string|null }
export interface HabitCompletion { id: UUID; habitId: UUID; localDate: string; completed: boolean; updatedAt: string }
export interface JournalEntry { id: UUID; title: string; content: string; categoryId: UUID|null; createdAt: string; updatedAt: string }
