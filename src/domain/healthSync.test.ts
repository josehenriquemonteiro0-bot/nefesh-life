import { describe, expect, it } from 'vitest';
import { applyHealthDays, heartAverages } from './healthSync';
import { blankState } from './sample';

describe('dados do app Saúde', () => {
  it('regista passos, sono e exercício sem contar treinos duas vezes', () => {
    const S = blankState();
    S.logs['2026-11-20'] = { sleepH: 6, workouts: [{ sessionId: 'forca-a', title: 'Força', minutes: 20, mvpa: 20, strength: true }] };
    expect(applyHealthDays(S, { '2026-11-20': { steps: 8000, sleepH: 7.5, exMin: 45, at: 'x' } })).toBe(true);
    const l = S.logs['2026-11-20'];
    expect(l.steps).toBe(8000);
    expect(l.sleepH).toBe(6); // o check-in manda
    expect(l.workouts!.map((w) => w.minutes)).toEqual([20, 25]);
    // receber o mesmo outra vez não muda nada
    expect(applyHealthDays(S, { '2026-11-20': { steps: 8000, sleepH: 7.5, exMin: 45, at: 'y' } })).toBe(false);
  });

  it('o sono medido atualiza-se quando o relógio acaba de gravar a noite; o escrito não', () => {
    const S = blankState();
    applyHealthDays(S, { '2026-11-21': { sleepH: 3.2, at: 'a' } }, 'device');
    expect(S.logs['2026-11-21'].sleepH).toBe(3.2);
    expect(applyHealthDays(S, { '2026-11-21': { sleepH: 7.4, at: 'b' } }, 'device')).toBe(true);
    expect(S.logs['2026-11-21'].sleepH).toBe(7.4);
  });

  it('guarda coração em repouso, variabilidade e peso, sem apagar o peso escrito', () => {
    const S = blankState();
    S.bodyLog = [{ date: '2026-11-20', peso: 70 }];
    applyHealthDays(S, { '2026-11-20': { rhr: 58, hrv: 41, kg: 71.24, at: 'a' }, '2026-11-21': { rhr: 60, kg: 70.86, at: 'a' } }, 'device');
    expect(S.logs['2026-11-20'].rhr).toBe(58);
    expect(S.bodyLog.find((e) => e.date === '2026-11-20')!.peso).toBe(70);
    expect(S.bodyLog.find((e) => e.date === '2026-11-21')).toEqual({ date: '2026-11-21', peso: 70.9, saude: true });
    expect(heartAverages(S, 7, new Date('2026-11-21T12:00:00'))).toEqual({ rhr: { value: 59, days: 2 }, hrv: { value: 41, days: 1 } });
    expect(applyHealthDays(S, { '2026-11-21': { rhr: 60, kg: 70.86, at: 'b' } }, 'device')).toBe(false);
  });
});
