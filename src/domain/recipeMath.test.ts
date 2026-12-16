import { describe, expect, it } from 'vitest';
import book from './recipeBook.json';

type R = { id: string; g: number; serves: string; ing: string[] };
const portions = (serves: string) => Number((/\((\d+) porç/.exec(serves) ?? /^(\d+)/.exec(serves))?.[1] ?? 1);
const total = (r: R) => {
  for (const i of r.ing) {
    const m = /(\d+(?:[.,]\d+)?)\s*g de Spirulina/.exec(i);
    if (m) return Number(m[1].replace(',', '.'));
  }
  return null;
};

describe('contas das receitas', () => {
  for (const loc of ['pt', 'br'] as const)
    it(`${loc}: Spirulina por porção = total da receita ÷ porções`, () => {
      for (const r of (book as unknown as Record<string, R[]>)[loc]) {
        const t = total(r);
        expect(t, `${r.id} sem a quantidade de Spirulina nos ingredientes`).not.toBeNull();
        expect(Math.abs(t! / portions(r.serves) - r.g), `${r.id}: ${t} g ÷ ${portions(r.serves)} ≠ ${r.g} g`).toBeLessThanOrEqual(0.05);
      }
    });
});
