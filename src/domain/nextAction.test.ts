import { describe, expect, it } from 'vitest';
import { keyDaysAgo } from './dates';
import { nextAction } from './nextAction';
import { blankState } from './sample';
import type { AppState } from './types';

const at = (h: number) => new Date(2026, 10, 20, h, 0);
const S = (): AppState => ({ ...blankState(at(9)), followLabel: true, ans: { goal: 'energia', peso: 70, prior: 'regular' }, planStart: keyDaysAgo(20, at(9)) });

describe('próxima ação do dia', () => {
  it('de manhã, a toma de Spirulina vem primeiro', () => {
    expect(nextAction(S(), {}, at(9))).toMatchObject({ kind: 'dose', slot: 0 });
  });
  it('depois da toma, a água atrasada', () => {
    expect(nextAction(S(), { doses: [true, true] }, at(15)).kind).toBe('agua');
  });
  it('à noite, com água em dia e refeições registadas, o check-in', () => {
    const meal = { id: 'x', name: 'x', grams: 1, kcal: 1, p: 0, c: 0, f: 0 };
    const r = nextAction(S(), { doses: [true, true], water: 20, meals: { jantar: [meal] } }, at(21));
    expect(r.kind).toBe('checkin');
  });
  it('nunca mostra uma hora que já passou: a toma fica "em atraso"', () => {
    const r = nextAction(S(), {}, at(11));
    expect(r).toMatchObject({ kind: 'dose', slot: 0, when: 'em atraso (era às 08:30)' });
    expect(r.title).toMatch(/^Toma em atraso/);
    expect(nextAction(S(), {}, at(8)).when).toBe('08:30');
  });
  it('em jejum, a hora da toma é a da 1.ª refeição (não o lembrete da manhã)', () => {
    const f = { ...S(), fasting: { on: true, protocol: '16:8', open: '12:00', spirulinaInWindow: true } } as unknown as AppState;
    const r = nextAction(f, { water: 20 }, at(9));
    expect(r.when).not.toBe('em atraso (era às 08:30)');
    expect(r.when).toBe('12:00');
  });
  it('com 2 tomas, diz qual é (dose 2 de 2)', () => {
    const big = { ...S(), followLabel: false, ans: { goal: 'energia' as const, peso: 110, prior: 'regular' as const } };
    const r = nextAction(big, { doses: [true], water: 20 }, at(12));
    expect(r).toMatchObject({ kind: 'dose', slot: 1 });
    expect(r.detail).toContain('dose 2 de 2');
  });
  it('tudo feito', () => {
    expect(nextAction(S(), { doses: [true, true], water: 20, e: 4 }, at(17)).kind).toBe('feito');
  });
});

describe('próxima ação: medicação', () => {
  it('a medicação da hora aparece depois da Spirulina', async () => {
    const { nextAction } = await import('./nextAction');
    const { blankState } = await import('./sample');
    const S = { ...blankState(), ans: { goal: 'energia' as const, peso: 70 }, planStart: '2026-11-01', care: { meds: [{ id: 'm', name: 'Levotiroxina', kind: 'medicamento' as const, times: ['09:00'], active: true }] } };
    const at = new Date('2026-11-20T09:30:00');
    const l = { doses: [true, true], water: 9 };
    expect(nextAction(S, l, at)).toMatchObject({ kind: 'med', med: 'm@09:00', title: 'Em atraso: Levotiroxina', when: 'em atraso (era às 09:00)' });
    expect(nextAction(S, l, new Date('2026-11-20T09:10:00'))).toMatchObject({ title: 'Levotiroxina', when: '09:00' });
    expect(nextAction(S, { ...l, meds: { 'm@09:00': true } }, at).kind).not.toBe('med');
    expect(nextAction(S, l, new Date('2026-11-20T13:30:00')).kind).not.toBe('med'); // mais de 3 h depois
  });
});

describe('próxima ação: água e desafio da semana', () => {
  it('"Mais N copos e fica em dia" e o desafio à hora certa, com hora sugerida', async () => {
    const { blankState } = await import('./sample');
    const S = { ...blankState(), ans: { goal: 'energia' as const, peso: 70 }, planStart: '2026-11-20', challenge: { area: 'movimento' as const, start: '2026-11-20', done: [] as string[] } };
    const water = nextAction(S, { doses: [true, true], water: 1 }, new Date('2026-11-21T15:00:00'));
    expect(water).toMatchObject({ kind: 'agua', when: 'agora' });
    expect(water.detail).toMatch(/^Já bebeu \d+ de \d+ copos hoje\. Beba mais \d+ agora para chegar à meta a tempo\.$/);
    const ch = nextAction(S, { doses: [true, true], water: 10 }, new Date('2026-11-21T13:30:00'));
    expect(ch).toMatchObject({ kind: 'desafio', title: '10 minutos de caminhada depois do almoço', when: '13:30, depois do almoço' });
    S.challenge.done = ['2026-11-21'];
    expect(nextAction(S, { doses: [true, true], water: 10 }, new Date('2026-11-21T13:30:00')).kind).not.toBe('desafio');
  });
});

describe('1.º dia à tarde', () => {
  it('quem se cadastra à tarde não vê "em atraso"', async () => {
    const { blankState } = await import('./sample');
    const now = new Date(2026, 11, 16, 15, 30);
    const S = { ...blankState(now), ans: { goal: 'energia' as const, peso: 68, prior: 'nunca' }, planStart: '2026-12-16', reminder: '08:30' };
    const r = nextAction(S, {}, now);
    expect(r.title).not.toMatch(/atraso/i);
    expect(r.when).toBe('hoje');
  });
});
