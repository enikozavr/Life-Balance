import { describe,it,expect } from 'vitest';
import { calculateWheelMetrics, migrateLegacyWheelAssessment } from '../../src/services/wheelMetrics';

describe('calculateWheelMetrics',()=>{
  it('calculates 100% balance when all areas have equal scores',()=>{
    expect(calculateWheelMetrics([{score:50},{score:50}])).toEqual({average:50,balance:100,highest:50,lowest:50,spread:0});
  });
  it('returns empty metrics',()=>{
    expect(calculateWheelMetrics([])).toEqual({average:0,balance:0,highest:0,lowest:0,spread:0});
  });
  it('returns zero balance for the maximum possible spread',()=>{
    expect(calculateWheelMetrics([{score:0},{score:100}])).toEqual({average:50,balance:0,highest:100,lowest:0,spread:100});
  });
  it('rejects values outside the 0–100% range',()=>{
    expect(()=>calculateWheelMetrics([{score:101}])).toThrow(RangeError);
    expect(()=>calculateWheelMetrics([{score:-1}])).toThrow(RangeError);
  });
  it('converts legacy 1–10 assessments and recalculates metrics',()=>{
    const migrated=migrateLegacyWheelAssessment({
      id:'old',schemaVersion:1,values:[{score:1},{score:5.5},{score:10}],
      average:5.5,balance:0,highest:10,lowest:1,spread:9,
    });
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.values.map(value=>value.score)).toEqual([0,50,100]);
    expect(migrated.average).toBe(50);
    expect(migrated.highest).toBe(100);
    expect(migrated.lowest).toBe(0);
    expect(migrated.spread).toBe(100);
    expect(migrated.balance).toBe(18);
  });
  it('does not convert an assessment that is already on the percentage scale',()=>{
    const assessment={schemaVersion:2,values:[{score:45}],average:45};
    expect(migrateLegacyWheelAssessment(assessment)).toBe(assessment);
  });
});
