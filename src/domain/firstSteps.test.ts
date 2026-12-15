import { describe, expect, it } from 'vitest';
import { firstSteps, firstWeekPath } from './firstSteps';
import { blankState } from './sample';

const NOW = new Date('2026-11-24T12:00:00');
const base = () => ({ ...blankState(NOW), ans: { name: 'Ana' } as never, planStart: '2026-11-24' });

describe('Primeiros passos', () => {
  it('3 passos que se marcam sozinhos, só nos dias 1 a 3', () => {
    const S = base();
    expect(firstSteps(S, NOW)).toMatchObject({ n: 0, all: false });
    S.logs['2026-11-24'] = { doses: [true], e: 4 };
    expect(firstSteps(S, NOW)).toMatchObject({ n: 2, done: { ritual: true, assistente: false, checkin: true } });
    S.usedCoach = true;
    expect(firstSteps(S, NOW)).toMatchObject({ n: 3, all: true });
    expect(firstSteps(S, new Date('2026-11-27T12:00:00'))).toBeNull();
    S.firstStepsDone = true;
    expect(firstSteps(S, NOW)).toBeNull();
  });
  it('não aparece antes da avaliação nem nos dados de exemplo', () => {
    expect(firstSteps({ ...base(), ans: null } as never, NOW)).toBeNull();
    expect(firstSteps({ ...base(), sample: true } as never, NOW)).toBeNull();
  });
});

describe('a sua primeira semana', () => {
  const base = { ans: { goal: 'energia' as const }, sample: false, planStart: '2026-12-15', logs: {}, evals: [{ date: '2026-12-15', sc: {} as never }] };
  it('no 1.º dia mostra o caminho, com o relatório do domingo', () => {
    const w = firstWeekPath(base as never, new Date('2026-12-15T10:00:00'))!;
    expect(w.day).toBe(1);
    expect(w.next).toBe('compara');
    expect(w.list.find((m) => m.id === 'relatorio')!.title).toContain('20/12');
    expect(w.list.find((m) => m.id === 'compara')!.how).toBe('Faltam 2 check-ins');
  });
  it('conta os check-ins e sai depois do 8.º dia', () => {
    const logs = { '2026-12-15': { e: 3 }, '2026-12-16': { e: 4 } };
    expect(firstWeekPath({ ...base, logs } as never, new Date('2026-12-16T10:00:00'))!.next).toBe('insight');
    expect(firstWeekPath(base as never, new Date('2026-12-24T10:00:00'))).toBeNull();
  });
});
