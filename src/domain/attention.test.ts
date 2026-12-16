import { describe, expect, it } from 'vitest';
import {
  BREAK_MS, DAILY_MS, FREE_LEVELS, LEVELS, emptyAttn, difficulty, focoParams, focoStars, focoStims, leftTodayMin, limitReached,
  needsPremium, nextLevel, paresDeck, paresParams, paresStars, recordResult, seqParams, seqStars, seqSteps, streakMs, unlocked,
} from './attention';
import { FEATURES, canAccess } from './features';
import { TIERS, attnSummary, tierFor, trackOf, type Tier } from './attention';

const rng = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

describe('fases e estrelas', () => {
  it('a fase seguinte abre com pelo menos uma estrela', () => {
    let a = emptyAttn();
    expect(unlocked(a, 'pares', 1)).toBe(true);
    expect(unlocked(a, 'pares', 2)).toBe(false);
    a = recordResult(a, 'pares', 1, 1);
    expect(unlocked(a, 'pares', 2)).toBe(true);
    expect(nextLevel(a, 'pares')).toBe(2);
    // repetir com mais estrelas guarda o melhor, nunca baixa
    a = recordResult(a, 'pares', 1, 3);
    a = recordResult(a, 'pares', 1, 2);
    expect(a.stars.pares?.[0]).toBe(3);
  });

  it('duas falhas seguidas facilitam; 3 estrelas voltam a subir', () => {
    let a = emptyAttn();
    a = recordResult(a, 'foco', 5, 0);
    expect(difficulty(a, 'foco', 5)).toBe(5);
    a = recordResult(a, 'foco', 5, 0);
    expect(difficulty(a, 'foco', 5)).toBe(4);
    a = recordResult(a, 'foco', 5, 0);
    a = recordResult(a, 'foco', 5, 0);
    expect(difficulty(a, 'foco', 5)).toBe(3);
    a = recordResult(a, 'foco', 5, 0);
    a = recordResult(a, 'foco', 5, 0);
    expect(difficulty(a, 'foco', 5)).toBe(3); // no máximo 2 de facilidade
    a = recordResult(a, 'foco', 5, 3);
    expect(difficulty(a, 'foco', 6)).toBe(5);
    expect(difficulty(emptyAttn(), 'foco', 1)).toBe(1);
  });

  it('a dificuldade cresce de forma regular nas 30 fases', () => {
    expect(seqParams(1)).toMatchObject({ length: 3, size: 3 });
    expect(seqParams(LEVELS).length).toBe(12);
    expect(seqParams(LEVELS).size).toBe(4);
    expect(paresParams(1).pairs).toBe(3);
    expect(paresParams(LEVELS).pairs).toBe(12);
    expect(focoParams(LEVELS).showMs).toBeLessThan(focoParams(1).showMs);
    for (let d = 2; d <= LEVELS; d++) {
      expect(seqParams(d).length).toBeGreaterThanOrEqual(seqParams(d - 1).length);
      expect(paresParams(d).pairs).toBeGreaterThanOrEqual(paresParams(d - 1).pairs);
    }
  });

  it('estrelas de cada exercício', () => {
    expect([1, 2, 3, 4].map(seqStars)).toEqual([3, 2, 1, 0]);
    expect(paresStars(6, 9)).toBe(3);
    expect(paresStars(6, 13)).toBe(2);
    expect(paresStars(6, 20)).toBe(1);
    expect(focoStars(18, 20)).toBe(3);
    expect(focoStars(16, 20)).toBe(2);
    expect(focoStars(13, 20)).toBe(1);
    expect(focoStars(12, 20)).toBe(0);
  });

  it('sorteios válidos', () => {
    const r = rng(7);
    for (let d = 1; d <= LEVELS; d++) {
      const s = seqSteps(d, r);
      const { size, length } = seqParams(d);
      expect(s).toHaveLength(length);
      s.forEach((c, i) => { expect(c).toBeLessThan(size * size); if (i) expect(c).not.toBe(s[i - 1]); });
      const deck = paresDeck(d, r);
      expect(deck).toHaveLength(paresParams(d).pairs * 2);
      new Set(deck).forEach((x) => expect(deck.filter((y) => y === x)).toHaveLength(2));
      const st = focoStims(d, r);
      const p = focoParams(d);
      expect(st).toHaveLength(p.count);
      expect(st.filter((x) => !x.target)).toHaveLength(Math.round(p.count * p.distractors));
      st.filter((x) => !x.target).forEach((x) => expect(x.shape === 'circulo' && x.color === 'verde').toBe(false));
    }
  });
});

describe('Premium e limite de tempo', () => {
  it('10 fases grátis por exercício', () => {
    expect(needsPremium(FREE_LEVELS)).toBe(false);
    expect(needsPremium(FREE_LEVELS + 1)).toBe(true);
    expect(FEATURES.atencao.tier).toBe('premium');
    expect(canAccess({}, 'atencao', false)).toBe(false);
    expect(canAccess({ premium: { source: 'subscription' } }, 'atencao', false)).toBe(true);
  });

  it('20 minutos por dia', () => {
    expect(leftTodayMin(undefined)).toBe(20);
    expect(limitReached({ attnMs: DAILY_MS - 1 })).toBe(false);
    expect(limitReached({ attnMs: DAILY_MS })).toBe(true);
    expect(leftTodayMin({ attnMs: 15 * 60_000 + 1 })).toBe(5);
  });

  it('minutos seguidos recomeçam depois de um intervalo', () => {
    let s = { ms: 0, last: 0 };
    s = streakMs(s, 1_000_000, 60_000);
    s = streakMs(s, 1_000_000 + 70_000, 60_000);
    expect(s.ms).toBe(120_000);
    s = streakMs(s, s.last + BREAK_MS + 1, 30_000);
    expect(s.ms).toBe(30_000);
  });
});

describe('níveis Iniciante, Médio e Difícil', () => {
  const tiers = TIERS.map((t) => t.id) as Tier[];
  it('cada nível começa mais difícil do que o anterior e cresce nas 30 fases', () => {
    for (let i = 1; i < tiers.length; i++) {
      const [a, b] = [tiers[i - 1], tiers[i]];
      expect(seqParams(1, b).length).toBeGreaterThan(seqParams(1, a).length);
      expect(paresParams(1, b).pairs).toBeGreaterThan(paresParams(1, a).pairs);
      expect(focoParams(1, b).showMs).toBeLessThan(focoParams(1, a).showMs);
      expect(seqParams(LEVELS, b).length).toBeGreaterThan(seqParams(LEVELS, a).length);
    }
    for (const t of tiers) for (let d = 2; d <= LEVELS; d++) {
      expect(seqParams(d, t).length).toBeGreaterThanOrEqual(seqParams(d - 1, t).length);
      expect(paresParams(d, t).pairs).toBeGreaterThanOrEqual(paresParams(d - 1, t).pairs);
      expect(focoParams(d, t).showMs).toBeLessThanOrEqual(focoParams(d - 1, t).showMs);
    }
  });

  it('sorteios válidos em todos os níveis', () => {
    const r = rng(3);
    for (const t of tiers) for (let d = 1; d <= LEVELS; d++) {
      const { size, length } = seqParams(d, t);
      const s = seqSteps(d, r, t);
      expect(s).toHaveLength(length);
      s.forEach((c) => expect(c).toBeLessThan(size * size));
      const deck = paresDeck(d, r, t);
      expect(deck).toHaveLength(paresParams(d, t).pairs * 2);
      expect(new Set(deck).size).toBe(paresParams(d, t).pairs);
      expect(focoStims(d, r, t)).toHaveLength(focoParams(d, t).count);
    }
  });

  it('progresso separado por nível; o Iniciante mantém o que já estava guardado', () => {
    expect(trackOf('pares', 'iniciante')).toBe('pares');
    expect(trackOf('pares', 'medio')).toBe('pares:medio');
    let a = recordResult({ stars: { pares: [3, 3] } }, 'pares:medio', 1, 2);
    expect(a.stars.pares).toEqual([3, 3]);
    expect(a.stars['pares:medio']).toEqual([2]);
    expect(tierFor(a, 'pares')).toBe('medio');
    a = { ...a, tier: { pares: 'iniciante' } };
    expect(tierFor(recordResult(a, 'pares', 3, 1), 'pares')).toBe('iniciante');
    expect(attnSummary(a).games.find((g) => g.id === 'pares')?.passed).toBe(2);
  });

  it('grátis só as 10 primeiras fases do Iniciante', () => {
    expect(needsPremium(10, 'iniciante')).toBe(false);
    expect(needsPremium(1, 'medio')).toBe(true);
    expect(needsPremium(1, 'dificil')).toBe(true);
  });
});
