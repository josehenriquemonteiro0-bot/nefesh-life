import { describe, expect, it } from 'vitest';
import { keyDaysAgo } from './dates';
import { blankState } from './sample';
import { todayFeedback } from './liveIndex';
import type { AppState } from './types';

const NOW = new Date('2026-12-16T12:00:00');
const base = (): AppState => ({ ...blankState(NOW), ans: { goal: 'energia', peso: 70, prior: 'regular' }, planStart: keyDaysAgo(20, NOW) });

describe('retorno do Índice no dia', () => {
  it('no 1.º dia explica quando os registos começam a contar e diz o que falta', () => {
    const S = base();
    S.logs[keyDaysAgo(0, NOW)] = { water: 2 };
    const f = todayFeedback(S, NOW);
    expect(f.delta).toBe(0);
    expect(f.waitDays).toBe(3);
    expect(f.missing).toEqual(['checkin', 'agua']);
  });
  it('com dias anteriores, os registos de hoje mexem no Índice', () => {
    const S = base();
    for (let i = 1; i <= 4; i++) S.logs[keyDaysAgo(i, NOW)] = { e: 2, water: 2 };
    S.logs[keyDaysAgo(0, NOW)] = { e: 5, water: 12 };
    const f = todayFeedback(S, NOW);
    expect(f.delta).toBeGreaterThan(0);
    expect(f.waitDays).toBe(0);
    expect(f.missing).toEqual([]);
  });
});
