import { describe,it,expect } from 'vitest';
import { calculateWheelMetrics } from '../../src/services/wheelMetrics';
describe('calculateWheelMetrics',()=>{it('calculates equal-score balance',()=>expect(calculateWheelMetrics([{score:5},{score:5}])).toEqual({average:5,balance:100,highest:5,lowest:5,spread:0}));it('returns empty metrics',()=>expect(calculateWheelMetrics([])).toEqual({average:0,balance:0,highest:0,lowest:0,spread:0}));it('rejects invalid scores',()=>expect(()=>calculateWheelMetrics([{score:11}])).toThrow(RangeError));});
