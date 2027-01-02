import { describe, expect, it } from 'vitest';
import { habitOverview, habitOverviewRange, habitBreakdown, goalOverview, previousPeriodRange, periodStart } from '../../src/services/analytics';
import type { Habit, HabitCompletion, Goal } from '../../src/types/domain';

const dailyHabit:Habit={id:'h1',title:'Daily',description:'',categoryId:null,startDate:'2026-12-01',frequency:'daily',weekdays:[],active:true,reminderTime:null};
const completion=(id:string,date:string):HabitCompletion=>({id,habitId:'h1',localDate:date,completed:true,updatedAt:''});

describe('analytics periods',()=>{
 it('creates an equal-length previous period',()=>{
  const now=new Date(2027,0,2,12);
  expect(periodStart('week',now)).toEqual(new Date(2026,11,27,12));
  expect(previousPeriodRange('week',now)).toEqual({start:new Date(2026,11,20,12),end:new Date(2026,11,26,12)});
  expect(previousPeriodRange('all',now)).toBeNull();
 });
});

describe('habit analytics',()=>{
 it('does not count an unfinished habit scheduled for today as a miss',()=>{
  const result=habitOverview([dailyHabit],[completion('c1','2027-01-01')],new Date(2027,0,2,12),'week');
  expect(result).toEqual({activeCount:1,scheduled:6,done:1,missed:5,pendingToday:1,rate:17});
 });
 it('counts the final day of a previous period as due, not as pending today',()=>{
  const result=habitOverviewRange([dailyHabit],[],new Date(2026,11,20,12),new Date(2026,11,26,12),new Date(2027,0,2,12));
  expect(result).toEqual({activeCount:1,scheduled:7,done:0,missed:7,pendingToday:0,rate:0});
 });
 it('counts today only when the habit has actually been completed',()=>{
  const result=habitOverview([dailyHabit],[completion('c1','2027-01-02')],new Date(2027,0,2,12),'week');
  expect(result).toEqual({activeCount:1,scheduled:7,done:1,missed:6,pendingToday:0,rate:14});
 });
 it('returns per-habit regularity and current streak',()=>{
  const rows=habitBreakdown([dailyHabit],[completion('c1','2027-01-01'),completion('c2','2027-01-02')],'week',new Date(2027,0,2,12));
  expect(rows[0]).toMatchObject({scheduled:7,done:2,missed:5,rate:29,streak:2,bestStreak:2});
 });
});

describe('goalOverview',()=>{
 it('summarizes statuses and detects overdue goals without counting completed goals as overdue',()=>{
  const goals:Goal[]=[
   {id:'g1',title:'In progress',description:'',categoryId:null,createdAt:'2026-12-01',deadline:'2027-01-01',priority:'high',status:'in-progress',progress:40,archived:false},
   {id:'g2',title:'Completed',description:'',categoryId:null,createdAt:'2026-12-01',deadline:'2026-12-20',priority:'low',status:'completed',progress:100,archived:false},
   {id:'g3',title:'Planned',description:'',categoryId:null,createdAt:'2026-12-01',deadline:'2027-02-01',priority:'medium',status:'planned',progress:0,archived:false}
  ];
  expect(goalOverview(goals,new Date(2027,0,2,12))).toEqual({total:3,active:2,completed:1,planned:1,inProgress:1,paused:0,cancelled:0,overdue:1,averageProgress:20});
 });
});
