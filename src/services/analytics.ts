import type { Habit, HabitCompletion, WheelAssessment, Goal, GoalProgress } from '../types/domain';
import { isHabitScheduled, localDateKey } from './habits';

export type AnalyticsPeriod = 'week' | 'month' | 'quarter' | 'year' | 'all';
const periodDays:Record<Exclude<AnalyticsPeriod,'all'>,number>={week:7,month:30,quarter:90,year:365};

export function periodStart(period: AnalyticsPeriod, now = new Date()): Date | null {
  if (period === 'all') return null;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  start.setDate(start.getDate() - (periodDays[period as keyof typeof periodDays]-1));
  return start;
}
export function previousPeriodRange(period:AnalyticsPeriod,now=new Date()):{start:Date;end:Date}|null{
  const currentStart=periodStart(period,now);
  if(!currentStart)return null;
  const end=new Date(currentStart);end.setDate(end.getDate()-1);
  const start=new Date(end);start.setDate(start.getDate()-(periodDays[period as keyof typeof periodDays]-1));
  return {start,end};
}
export function filterAssessments(assessments: WheelAssessment[], period: AnalyticsPeriod, now = new Date()) {
  const start = periodStart(period, now);
  return assessments.filter(item => !start || new Date(item.assessedAt) >= start).slice().sort((a, b) => a.assessedAt.localeCompare(b.assessedAt));
}
export function filterAssessmentsInRange(assessments:WheelAssessment[],start:Date,end:Date){
  const from=localDateKey(start),to=localDateKey(end);
  return assessments.filter(item=>{const key=localDateKey(new Date(item.assessedAt));return key>=from&&key<=to;}).slice().sort((a,b)=>a.assessedAt.localeCompare(b.assessedAt));
}
export function habitOverviewRange(habits:Habit[],completions:HabitCompletion[],start:Date|null,endDate=new Date(),todayDate=new Date()){
  const active=habits.filter(habit=>habit.active);
  const todayKey=localDateKey(todayDate);
  const completedKeys=new Set(completions.filter(item=>item.completed).map(item=>`${item.habitId}|${item.localDate}`));
  let scheduled=0,done=0,pendingToday=0;
  for(const habit of active){
    const habitStart=new Date(`${habit.startDate}T12:00:00`);
    const rangeStart=start?new Date(start):new Date(habitStart);
    const cursor=new Date(Math.max(habitStart.getTime(),rangeStart.getTime()));
    cursor.setHours(12,0,0,0);
    const end=new Date(endDate);end.setHours(12,0,0,0);
    for(;cursor<=end;cursor.setDate(cursor.getDate()+1)){
      if(!isHabitScheduled(habit,cursor))continue;
      const key=localDateKey(cursor),isDone=completedKeys.has(`${habit.id}|${key}`);
      if(key===todayKey&&!isDone){pendingToday++;continue;}
      scheduled++;
      if(isDone)done++;
    }
  }
  return {activeCount:active.length,scheduled,done,missed:scheduled-done,pendingToday,rate:scheduled?Math.round(done/scheduled*100):0};
}
export function habitOverview(habits: Habit[], completions: HabitCompletion[], now = new Date(), period: AnalyticsPeriod = 'all') {
  return habitOverviewRange(habits,completions,periodStart(period,now),now,now);
}
export function habitBreakdown(habits:Habit[],completions:HabitCompletion[],period:AnalyticsPeriod='all',now=new Date()){
  const start=periodStart(period,now),todayKey=localDateKey(now);
  const completedKeys=new Set(completions.filter(item=>item.completed).map(item=>`${item.habitId}|${item.localDate}`));
  return habits.filter(habit=>habit.active).map(habit=>{
    const habitStart=new Date(`${habit.startDate}T12:00:00`);
    const cursor=new Date(Math.max(habitStart.getTime(),start?.getTime()??habitStart.getTime()));
    cursor.setHours(12,0,0,0);
    const end=new Date(now);end.setHours(12,0,0,0);
    let scheduled=0,done=0,missed=0,streak=0,bestStreak=0,run=0;
    const scheduledDays:{key:string;done:boolean}[]=[];
    for(;cursor<=end;cursor.setDate(cursor.getDate()+1)){
      if(!isHabitScheduled(habit,cursor))continue;
      const key=localDateKey(cursor),isDone=completedKeys.has(`${habit.id}|${key}`);
      if(key===todayKey&&!isDone)continue;
      scheduled++;if(isDone)done++;else missed++;
      scheduledDays.push({key,done:isDone});
      if(isDone){run++;bestStreak=Math.max(bestStreak,run);}else run=0;
    }
    for(let i=scheduledDays.length-1;i>=0;i--){if(scheduledDays[i].done)streak++;else break;}
    return {habit,scheduled,done,missed,rate:scheduled?Math.round(done/scheduled*100):0,streak,bestStreak};
  }).sort((a,b)=>b.rate-a.rate||b.scheduled-a.scheduled);
}
export function goalOverview(goals: Goal[], now=new Date()) {
  const visible=goals.filter(goal=>!goal.archived);
  const active=visible.filter(goal=>!['completed','cancelled','paused'].includes(goal.status));
  const completed=visible.filter(goal=>goal.status==='completed');
  const today=localDateKey(now);
  const overdue=active.filter(goal=>!!goal.deadline&&goal.deadline<today);
  const averageProgress=active.length?Math.round(active.reduce((sum,goal)=>sum+goal.progress,0)/active.length):0;
  return {
    total:visible.length,active:active.length,completed:completed.length,
    planned:visible.filter(goal=>goal.status==='planned').length,
    inProgress:visible.filter(goal=>goal.status==='in-progress').length,
    paused:visible.filter(goal=>goal.status==='paused').length,
    cancelled:visible.filter(goal=>goal.status==='cancelled').length,
    overdue:overdue.length,averageProgress
  };
}


export interface GoalHistoryAnalytics {
  completedInPeriod:number;
  averageCompletionDays:number|null;
  postponements:number;
  staleGoals:{goal:Goal;daysSinceUpdate:number;lastUpdatedAt:string}[];
}
export function goalHistoryAnalytics(goals:Goal[],history:GoalProgress[],period:AnalyticsPeriod='all',now=new Date()):GoalHistoryAnalytics{
  const visible=goals.filter(goal=>!goal.archived);
  const start=periodStart(period,now);
  const isInPeriod=(event:GoalProgress)=>!start||localDateKey(new Date(event.changedAt))>=localDateKey(start);
  const completionEvents:GoalProgress[]=[];
  for(const goal of visible){
    const events=history.filter(item=>item.goalId===goal.id&&item.kind!=='daily-checkin').slice().sort((x,y)=>x.changedAt.localeCompare(y.changedAt));
    const explicit=events.filter(item=>item.kind==='status-change'&&item.newStatus==='completed');
    if(explicit.length) completionEvents.push(...explicit.filter(isInPeriod));
    else {
      const legacy=events.filter(item=>item.progress>=100&&item.kind!=='deadline-change');
      if(legacy.length){const event=legacy[0];if(isInPeriod(event))completionEvents.push(event);}
    }
  }
  const durations=completionEvents.flatMap(event=>{
    const goal=visible.find(item=>item.id===event.goalId);
    if(!goal)return [];
    const startDate=goal.startDate??localDateKey(new Date(goal.createdAt));
    const completedDate=localDateKey(new Date(event.changedAt));
    const days=Math.floor((new Date(completedDate+'T12:00:00').getTime()-new Date(startDate+'T12:00:00').getTime())/86400000);
    return days>=0?[days]:[];
  });
  const postponements=history.filter(event=>event.kind==='deadline-change'&&isInPeriod(event)&&!!event.previousDeadline&&!!event.newDeadline&&event.newDeadline>event.previousDeadline).length;
  const staleGoals=visible.filter(goal=>!['completed','cancelled'].includes(goal.status)).flatMap(goal=>{
    const activity=history.filter(event=>event.goalId===goal.id&&event.kind!=='daily-checkin').sort((x,y)=>y.changedAt.localeCompare(x.changedAt))[0];
    const lastUpdatedAt=activity?.changedAt??goal.createdAt;
    const daysSinceUpdate=Math.max(0,Math.floor((now.getTime()-new Date(lastUpdatedAt).getTime())/86400000));
    return daysSinceUpdate>=14?[{goal,daysSinceUpdate,lastUpdatedAt}]:[];
  }).sort((x,y)=>y.daysSinceUpdate-x.daysSinceUpdate);
  return {completedInPeriod:completionEvents.length,averageCompletionDays:durations.length?Math.round(durations.reduce((sum,value)=>sum+value,0)/durations.length*10)/10:null,postponements,staleGoals};
}
