import { describe, expect, it } from 'vitest';
import { PRODUCTS, capsEquivalent, doseText, setMarket } from './lots';
import { calcPlan } from './plan';

describe('rótulos do Brasil', () => {
  it('pó de 120 g com 1 dose de 2 g por dia; cápsulas 4/dia', () => {
    setMarket('BR');
    expect(PRODUCTS.po.grams).toBe(120);
    expect(PRODUCTS.po.dailyMax).toBe(2);
    expect(capsEquivalent('po')).toBe(240); // 60 doses de 2 g
    expect(doseText(4, 'po')).toBe('2 g (1 dose)');
    expect(calcPlan({ goal: 'energia', peso: 70 }, { format: 'po' }).caps).toBe(4);
    expect(calcPlan({ goal: 'energia', peso: 70 }, { format: 'caps' }).caps).toBe(4);
  });
});
