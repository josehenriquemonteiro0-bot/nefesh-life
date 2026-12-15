import { describe, expect, it } from 'vitest';
import { MEDITATIONS, estimateSeconds, suggested } from './meditations';

describe('biblioteca de meditação', () => {
  it('tem 16 sessões, 6 grátis, e cada uma dura o que anuncia', () => {
    expect(MEDITATIONS).toHaveLength(16);
    expect(MEDITATIONS.filter((m) => m.free).map((m) => m.id)).toEqual(['ritual', 'ansiedade', 'pausa', 'desligar', 'pmr', 'acordado']);
    for (const m of MEDITATIONS) {
      const min = estimateSeconds(m) / 60;
      expect(min, m.id).toBeGreaterThan(m.minutes * 0.97);
      expect(min, m.id).toBeLessThan(m.minutes * 1.03);
    }
  });
  it('escreve sempre "Spirulina" e sugere a sessão do momento', () => {
    expect(JSON.stringify(MEDITATIONS)).not.toMatch(/espirulina/i);
    expect(suggested(7)).toBe('ritual');
    expect(suggested(22)).toBe('desligar');
    expect(suggested(15)).toBe('pausa');
    expect(suggested(15, 5)).toBe('ansiedade');
  });
});
