import { describe, expect, it } from 'vitest';
import { capsEquivalent, doseNutrients, doseText, lotFor, parseScan } from './lots';
import { RECIPES, recipeOfDay } from './recipes';
import { blankState } from './sample';
import { keyDaysAgo } from './dates';
import { stock } from './stats';

describe('parseScan', () => {
  it('lê um código de laudo em texto simples', () => {
    expect(parseScan('GCL_26_1372').code).toBe('GCL_26_1372');
    expect(parseScan('gcl-26-1372').code).toBe('GCL_26_1372');
  });
  it('lê o lote e o produto a partir de um URL', () => {
    const r = parseScan('https://www.nefeshglobal.shop/laudo?lote=GCL_26_1372&p=nibs');
    expect(r).toMatchObject({ code: 'GCL_26_1372', product: 'nibs', url: 'https://www.nefeshglobal.shop/laudo?lote=GCL_26_1372&p=nibs' });
  });
  it('encontra o lote no caminho do URL', () => {
    expect(parseScan('https://nefesh.pt/lotes/GCL_26_1372.pdf').code).toBe('GCL_26_1372');
  });
  it('reconhece o QR atual dos rótulos (certificado no Google Drive)', () => {
    expect(parseScan('https://drive.google.com/file/d/1RmLRQ1rWUAZMCPHXcSYjnDGr-0KaswGD/view?usp=drivesdk').code).toBe('GCL_26_1372');
  });
  it('guarda o URL mesmo sem código reconhecível', () => {
    const r = parseScan('https://drive.google.com/file/d/abc123/view');
    expect(r.code).toBeNull();
    expect(r.url).toContain('drive.google.com');
  });
});

describe('doseText', () => {
  it('mostra cápsulas ou gramas com colheres de chá', () => {
    expect(doseText(4, 'caps')).toBe('4 cápsulas');
    expect(doseText(6, 'po')).toBe('3 g (1 colher de chá)');
    expect(doseText(3, 'nibs')).toBe('1,5 g (½ colher de chá)');
  });
});

describe('lote e nutrientes', () => {
  it('calcula o que 3 g fornecem com base no laudo', () => {
    const lot = lotFor('GCL_26_1372')!;
    const fe = doseNutrients(lot, 3).find((n) => n.key === 'ferro')!;
    expect(fe.mg).toBeCloseTo(0.78, 2);
    expect(fe.pct).toBeCloseTo((0.78 / 14) * 100, 1);
  });
  it('desconhece lotes que não estão registados', () => {
    expect(lotFor('XYZ_00_0000')).toBeNull();
  });
  it('converte embalagens em cápsulas-equivalentes', () => {
    expect(capsEquivalent('caps')).toBe(120);
    expect(capsEquivalent('po')).toBe(120);
  });
});

describe('dose do rótulo', () => {
  it('quem começa agora toma 4 cápsulas (2 g) e o stock baixa 4', () => {
    const now = new Date(2026, 10, 19, 16);
    const S = { ...blankState(now), ans: { goal: 'energia' as const, peso: 70, prior: 'nunca' }, planStart: keyDaysAgo(0, now), stockStart: keyDaysAgo(0, now) };
    S.logs[keyDaysAgo(0, now)] = { doses: [true] };
    expect(stock(S, now).used).toBe(4);
  });
});

describe('receitas', () => {
  it('a toma feita com receita não gasta cápsulas do stock', () => {
    const now = new Date(2026, 10, 19, 10);
    const S = { ...blankState(now), ans: { goal: 'energia' as const, peso: 70, prior: 'regular' }, followLabel: false, stockStart: keyDaysAgo(5, now) };
    S.logs[keyDaysAgo(1, now)] = { doses: [true, true] };
    S.logs[keyDaysAgo(0, now)] = { doses: [true, true], viaRecipe: { 0: 'verde-tropical' } };
    expect(stock(S, now).used).toBe(9);
  });
  it('a Spirulina nunca vai ao calor e há sempre Spirulina por porção', () => {
    for (const r of RECIPES) {
      expect(r.grams).toBeGreaterThan(0);
      // há passos com calor (salmão no forno, panquecas, sopa), mas a Spirulina nunca está no mesmo passo
      for (const st of r.steps.filter((x) => /ferv|forno|lume|fogo|frigideira|grelh|micro-ondas|cozinh/i.test(x))) expect(st).not.toMatch(/Spirulina/);
    }
    expect(recipeOfDay('desporto', 3).goals).toContain('desporto');
  });
});
