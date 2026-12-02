import { describe, expect, it } from 'vitest';
import { activityIndex, ageForVo2, checkInput, estimateVo2, metabolicAge, rangeOf, referenceAt } from './metabolicAge';

describe('idade metabólica (modelo HUNT)', () => {
  it('índice de atividade como no questionário HUNT (0 a 15)', () => {
    expect(activityIndex({ freq: 3, intensity: 2, duration: 2 })).toBeCloseTo(2.5 * 2 * 0.75);
    expect(activityIndex({ freq: 4, intensity: 3, duration: 3 })).toBe(15);
    expect(activityIndex({ freq: 1, intensity: 3, duration: 3 })).toBe(0);
  });

  it('equações publicadas (homens e mulheres)', () => {
    const m = { sex: 'm' as const, age: 44, waist: 95, rhr: 65, freq: 3 as const, intensity: 2 as const, duration: 2 as const };
    expect(estimateVo2(m)).toBeCloseTo(100.27 - 0.296 * 44 - 0.369 * 95 - 0.155 * 65 + 0.226 * 3.75, 6);
    const f = { ...m, sex: 'f' as const, waist: 80, rhr: 68 };
    expect(estimateVo2(f)).toBeCloseTo(74.736 - 0.247 * 44 - 0.259 * 80 - 0.114 * 68 + 0.198 * 3.75, 6);
  });

  it('a idade de referência devolve a média do HUNT 3 e o inverso bate certo', () => {
    expect(referenceAt('m', 25).mean).toBeCloseTo(54.4);
    expect(referenceAt('f', 50).mean).toBeCloseTo(36.4);
    expect(ageForVo2('m', 47.2)).toBeCloseTo(45);
    expect(ageForVo2('f', 31.1)).toBeCloseTo(65);
    expect(ageForVo2('m', 70)).toBe(18);
    expect(ageForVo2('f', 10)).toBe(90);
  });

  it('quem treina e tem cintura baixa fica mais novo; o sedentário fica mais velho; as mudanças mostram os anos', () => {
    const fit = metabolicAge({ sex: 'f', age: 45, waist: 70, rhr: 56, freq: 4, intensity: 2, duration: 2, height: 165 });
    expect(fit.diff).toBeLessThan(-5);
    expect(fit.level).toBe('muito acima');
    expect(metabolicAge({ sex: 'f', age: 44, waist: 80, rhr: 68, freq: 3, intensity: 2, duration: 2 }).level).toBe('abaixo');
    const sed = metabolicAge({ sex: 'm', age: 45, waist: 108, rhr: 78, freq: 0, intensity: 1, duration: 0, height: 175 });
    expect(sed.diff).toBeGreaterThan(5);
    expect(sed.level).toMatch(/abaixo/);
    expect(sed.gains.map((g) => g.id)).toEqual(expect.arrayContaining(['atividade', 'cintura', 'fc']));
    expect(sed.gains[0].years).toBeGreaterThan(sed.gains[sed.gains.length - 1].years - 0.001);
    expect(sed.whtr).toBeCloseTo(0.62);
  });

  it('valida as respostas', () => {
    expect(checkInput({})).toMatch(/sexo/);
    expect(checkInput({ sex: 'f', age: 40, waist: 80, rhr: 200, freq: 1, intensity: 1, duration: 1 })).toMatch(/frequência cardíaca/);
    expect(checkInput({ sex: 'f', age: 40, waist: 80, rhr: 66, freq: 1, intensity: 1, duration: 1 })).toBeNull();
  });
});

describe('faixa de 5 anos', () => {
  it('à volta da estimativa e dentro dos limites', () => {
    const r = metabolicAge({ sex: 'm', age: 44, waist: 98, rhr: 66, freq: 3, intensity: 2, duration: 2, height: 178 });
    expect(r.range[1] - r.range[0]).toBe(5);
    expect(r.metaAge).toBeGreaterThanOrEqual(r.range[0]);
    expect(r.metaAge).toBeLessThanOrEqual(r.range[1]);
    expect(rangeOf(20)).toEqual([18, 23]);
  });
});
