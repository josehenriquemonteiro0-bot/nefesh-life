import { describe, expect, it } from 'vitest';
import { check, count, periodKey } from './limits';
import { inWelcome } from './premiumGate';

const mem = () => { const m = new Map<string, string>(); return { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void m.set(k, v) }; };

describe('limites da IA por semana, por mês e boas-vindas', () => {
  it('a semana começa à segunda e o mês muda no dia 1', () => {
    expect(periodKey(new Date('2026-12-16T12:00:00Z'), 'semana')).toBe('s2026-12-14');
    expect(periodKey(new Date('2026-12-20T12:00:00Z'), 'semana')).toBe('s2026-12-14');
    expect(periodKey(new Date('2026-12-21T12:00:00Z'), 'semana')).toBe('s2026-12-21');
    expect(periodKey(new Date('2026-12-31T12:00:00Z'), 'mes')).toBe('m2026-12');
  });
  it('3 fotos grátis por semana: a 4.ª da mesma semana é recusada, na semana seguinte volta a abrir', async () => {
    const kv = mem(); const lim = { device: 3, ip: 12, global: 1e9 };
    for (const d of ['2026-12-14', '2026-12-16', '2026-12-18']) {
      const t = new Date(`${d}T12:00:00Z`);
      expect((await check(kv, lim, 'dev-1', 'ip', t, 'fw', 'semana')).ok).toBe(true);
      await count(kv, lim, 'dev-1', 'ip', t, 'fw', 'semana');
    }
    expect((await check(kv, lim, 'dev-1', 'ip', new Date('2026-12-20T12:00:00Z'), 'fw', 'semana')).ok).toBe(false);
    expect((await check(kv, lim, 'dev-1', 'ip', new Date('2026-12-21T12:00:00Z'), 'fw', 'semana')).ok).toBe(true);
  });
  it('boas-vindas: 3 dias desde o primeiro pedido à IA', async () => {
    const kv = mem(); const t0 = Date.parse('2026-12-15T10:00:00Z');
    expect(await inWelcome(kv, 'dev-abc12345', t0)).toBe(true);
    expect(await inWelcome(kv, 'dev-abc12345', t0 + 2.9 * 86400000)).toBe(true);
    expect(await inWelcome(kv, 'dev-abc12345', t0 + 3.1 * 86400000)).toBe(false);
    expect(await inWelcome(kv, 'sem-id', t0)).toBe(false);
  });
});
