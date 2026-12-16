import { describe, expect, it } from 'vitest';
import { LEVELS, TIERS, GAMES } from './attention';
import { THEMES, countOccurrences, lineCells, makePuzzle, matchPath, matchSelection, tapPath, palavrasParams, palavrasStars, plain, themeFor } from './wordsearch';
import { toBR } from '../i18n/ptBR';

const rng = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

describe('caça-palavras', () => {
  it('faz parte dos exercícios de atenção', () => {
    expect(GAMES.map((g) => g.id)).toContain('palavras');
  });

  it('tira acentos e cedilha na grelha', () => {
    expect(plain('MAÇÃ')).toBe('MACA');
    expect(plain('CORAÇÃO')).toBe('CORACAO');
    expect(plain('TRIÂNGULO')).toBe('TRIANGULO');
  });

  it('cada tema tem palavras suficientes e sem repetições', () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(15);
    for (const th of THEMES) {
      expect(new Set(th.words.map(plain)).size).toBe(th.words.length);
      expect(th.words.length).toBeGreaterThanOrEqual(15);
      expect(Math.max(...th.words.map((w) => plain(w).length))).toBeLessThanOrEqual(10);
    }
  });

  it('as palavras escrevem-se igual em Portugal e no Brasil', () => {
    for (const th of THEMES) {
      expect(toBR(th.name)).toBe(th.name);
      for (const w of th.words) expect(toBR(w)).toBe(w);
    }
  });

  it('todas as fases de todos os níveis montam uma grelha válida', () => {
    let seed = 7;
    for (const t of TIERS)
      for (let level = 1; level <= LEVELS; level++) {
        const p = palavrasParams(level, t.id);
        const pz = makePuzzle(level, level, rng(seed++), t.id);
        expect(pz.grid.length).toBe(p.size * p.size);
        expect(pz.grid.every((c) => /^[A-Z]$/.test(c))).toBe(true);
        expect(pz.placed.length).toBe(Math.min(p.words, pz.theme.words.filter((w) => plain(w).length <= p.size).length));
        for (const q of pz.placed) {
          expect(q.cells.map((c) => pz.grid[c]).join('')).toBe(q.text);
          expect(countOccurrences(pz.grid, pz.size, q.text)).toBe(1);
          // as células estão em linha reta
          expect(lineCells(pz.size, q.cells[0], q.cells[q.cells.length - 1])).toEqual(q.cells);
        }
      }
  });

  it('no Iniciante as palavras vão só para a direita e para baixo nas primeiras fases', () => {
    for (let s = 1; s < 30; s++) {
      const pz = makePuzzle(1, 1, rng(s), 'iniciante');
      for (const q of pz.placed) {
        const step = q.cells[1] - q.cells[0];
        expect([1, pz.size]).toContain(step);
      }
    }
  });

  it('a seleção aceita a palavra nos dois sentidos, uma vez só', () => {
    const pz = makePuzzle(3, 3, rng(3), 'iniciante');
    const q = pz.placed[0];
    const fwd = lineCells(pz.size, q.cells[0], q.cells[q.cells.length - 1])!;
    expect(matchSelection(pz, fwd, new Set())?.word).toBe(q.word);
    expect(matchSelection(pz, [...fwd].reverse(), new Set())?.word).toBe(q.word);
    expect(matchSelection(pz, fwd, new Set([q.word]))).toBeNull();
    expect(matchSelection(pz, fwd.slice(0, -1), new Set())).toBeNull();
    expect(lineCells(10, 0, 12)).toBeNull(); // não alinhadas
  });

  it('a dificuldade cresce: grelha, número de palavras e menos tempo para memorizar', () => {
    for (const t of TIERS) {
      expect(palavrasParams(LEVELS, t.id).size).toBeGreaterThanOrEqual(palavrasParams(1, t.id).size);
      expect(palavrasParams(LEVELS, t.id).words).toBeGreaterThan(palavrasParams(1, t.id).words);
    }
    expect(palavrasParams(1, 'iniciante').memorizeMs).toBe(0);
    expect(palavrasParams(LEVELS, 'medio').memorizeMs).toBeLessThan(palavrasParams(1, 'medio').memorizeMs);
    expect(palavrasParams(1, 'dificil').dirs.length).toBe(8);
  });

  it('estrelas: tempo no Iniciante, ver a lista no Médio e no Difícil', () => {
    expect(palavrasStars('iniciante', 4, 50_000, 0)).toBe(3);
    expect(palavrasStars('iniciante', 4, 100_000, 0)).toBe(2);
    expect(palavrasStars('iniciante', 4, 300_000, 0)).toBe(1);
    expect([0, 1, 2, 5].map((n) => palavrasStars('medio', 6, 1, n))).toEqual([3, 2, 1, 1]);
  });

  it('os temas vão rodando e cada nível começa num tema diferente', () => {
    expect(themeFor(1).id).not.toBe(themeFor(2).id);
    expect(themeFor(1, 'iniciante').id).not.toBe(themeFor(1, 'medio').id);
    expect(themeFor(1 + THEMES.length).id).toBe(themeFor(1).id);
  });
});

describe('caça-palavras: tocar letra a letra', () => {
  it('junta letras vizinhas na mesma direção e encontra a palavra', () => {
    const pz = makePuzzle(5, 5, rng(11), 'iniciante');
    const q = pz.placed[0];
    let path: number[] = [];
    let hit = null;
    for (const c of q.cells) { path = tapPath(pz.size, path, c); hit = matchPath(pz, path, new Set()); }
    expect(hit?.word).toBe(q.word);
    // também de trás para a frente
    path = [];
    for (const c of [...q.cells].reverse()) { path = tapPath(pz.size, path, c); hit = matchPath(pz, path, new Set()); }
    expect(hit?.word).toBe(q.word);
  });
  it('tocar outra vez na última letra apaga-a; letra fora do caminho recomeça', () => {
    expect(tapPath(8, [], 0)).toEqual([0]);
    expect(tapPath(8, [0], 1)).toEqual([0, 1]);
    expect(tapPath(8, [0, 1], 2)).toEqual([0, 1, 2]);
    expect(tapPath(8, [0, 1, 2], 2)).toEqual([0, 1]);
    expect(tapPath(8, [0, 1], 9)).toEqual([9]); // mudou de direção
    expect(tapPath(8, [0, 1], 30)).toEqual([30]); // longe
    expect(tapPath(8, [0], 9)).toEqual([0, 9]); // diagonal
  });
});
