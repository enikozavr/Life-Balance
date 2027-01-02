import { describe, expect, it } from 'vitest';
import { habitStats } from '../../src/services/habits';
import type { Habit, HabitCompletion } from '../../src/types/domain';

const habit:Habit={id:'h1',title:'Daily',description:'',categoryId:null,startDate:'2027-01-01',frequency:'daily',weekdays:[],active:true,reminderTime:null};
const done=(date:string):HabitCompletion=>({id:'c-'+date,habitId:'h1',localDate:date,completed:true,updatedAt:''});

describe('habitStats',()=>{
  it('does not count an unfinished habit scheduled for today as missed',()=>{
    const result=habitStats(habit,[done('2027-01-01')],new Date(2027,0,2,12));
    expect(result).toEqual({scheduled:1,done:1,rate:100,streak:1,longest:1});
  });
  it('counts today in the rate only after completion',()=>{
    const result=habitStats(habit,[done('2027-01-01'),done('2027-01-02')],new Date(2027,0,2,12));
    expect(result).toEqual({scheduled:2,done:2,rate:100,streak:2,longest:2});
  });
});
