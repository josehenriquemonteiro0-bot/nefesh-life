import { describe, expect, it } from 'vitest';
import { fmtClock } from './RoundTimer';

describe('fmtClock', () => {
  it('formata minutos e segundos', () => {
    expect(fmtClock(0)).toBe('0:00');
    expect(fmtClock(65_400)).toBe('1:05');
    expect(fmtClock(3_725_000)).toBe('1:02:05');
    expect(fmtClock(-5)).toBe('0:00');
  });
});
